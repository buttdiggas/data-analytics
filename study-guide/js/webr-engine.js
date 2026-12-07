/* webR engine for the R Lab (js/rlab.js) — real R 4.x compiled to WebAssembly (webR, by Posit).
   Loaded lazily by rlab.js only when the learner switches the R Lab to "Real R (webR)".
   - Fetches webR ONLY from the official r-wasm CDN (webr.r-wasm.org) and packages from the default
     webR repo (repo.r-wasm.org). No other third-party calls.
   - GitHub Pages cannot send COOP/COEP headers, so the PostMessage channel is used (works without
     cross-origin isolation; limitation: a running computation cannot be interrupted — use Restart R).
   Defines SG.webr only (no globals). Plain ES2020 script; webR itself is pulled in with dynamic import(). */
(function () {
  'use strict';
  if (typeof SG === 'undefined' || SG.webr) return;
  const VERSION = '0.6.1';
  const BASE = 'https://webr.r-wasm.org/v' + VERSION + '/';
  const SIZE_HINT = '~20 MB (+ packages on demand)';

  let webR = null, starting = null, gen = 0, busy = 0, rver = null;
  let queue = Promise.resolve();
  const installed = new Set();
  const unavailable = new Set();
  const listeners = new Set();
  let status = { phase: 'idle', text: 'Real R not loaded' };

  function emit(phase, text, extra) {
    status = Object.assign({ phase, text, gen, rversion: rver }, extra || {});
    listeners.forEach(cb => { try { cb(status); } catch (e) { /* ignore */ } });
  }
  const readyText = () => 'Real R ready — ' + (rver || 'R') + ' (webR ' + VERSION + ')';
  const supported = () => typeof WebAssembly === 'object' && typeof Worker !== 'undefined' && typeof Promise !== 'undefined';

  /* ---------- R-side helpers (attached as "tools:sg") ---------- */
  const BOOT = String.raw`
local({
  if ("tools:sg" %in% search()) detach("tools:sg")
  sg <- attach(NULL, name = "tools:sg", warn.conflicts = FALSE)
  envs <- new.env(); st <- new.env()
  st$libs <- character(0); st$help <- character(0); st$viewed <- character(0)
  st$looked <- FALSE; st$plotted <- 0L; st$help_html <- NULL; st$help_topic <- NULL; st$view <- NULL
  st$last <- list(); st$last_plot <- list()
  fns <- list()
  fns$.sg_env <- function(id) {
    if (!exists(id, envir = envs, inherits = FALSE)) assign(id, new.env(parent = globalenv()), envir = envs)
    get(id, envir = envs, inherits = FALSE)
  }
  fns$.sg_reset <- function(id) {
    assign(id, new.env(parent = globalenv()), envir = envs)
    st$last[[id]] <- NULL; st$last_plot[[id]] <- NULL
    st$libs <- character(0); st$help <- character(0); st$viewed <- character(0); st$looked <- FALSE; st$plotted <- 0L
    invisible(NULL)
  }
  core <- c("ggplot2", "tibble", "tidyr", "dplyr", "purrr", "stringr", "forcats")
  fns$library <- function(package, help, pos = 2, lib.loc = NULL, character.only = FALSE, logical.return = FALSE,
                          warn.conflicts, quietly = FALSE, verbose = getOption("verbose"), ...) {
    if (missing(package)) {
      if (!missing(help)) return(base::library(help = help, character.only = character.only))
      return(base::library())
    }
    pkg <- if (character.only) package else as.character(substitute(package))
    st$libs <- unique(c(st$libs, pkg))
    if (identical(pkg, "tidyverse") && !requireNamespace("tidyverse", quietly = TRUE)) {
      ok <- core[vapply(core, requireNamespace, logical(1), quietly = TRUE)]
      for (p in rev(ok)) suppressPackageStartupMessages(base::library(p, character.only = TRUE))
      if (!quietly) message("(webR) Attached the core tidyverse packages: ", paste(ok, collapse = ", "),
                            ".\n(The full 'tidyverse' meta-package is not downloaded to save ~40 s; this is what it attaches.)")
      return(invisible(if (logical.return) TRUE else .packages()))
    }
    args <- list(pkg, pos = pos, lib.loc = lib.loc, character.only = TRUE, logical.return = logical.return,
                 quietly = quietly, verbose = verbose)
    if (!missing(warn.conflicts)) args$warn.conflicts <- warn.conflicts
    do.call(base::library, args)
  }
  fns$require <- function(package, ..., character.only = FALSE) {
    pkg <- if (character.only) package else as.character(substitute(package))
    st$libs <- unique(c(st$libs, pkg))
    if (identical(pkg, "tidyverse")) { library("tidyverse", character.only = TRUE); return(invisible(TRUE)) }
    base::require(pkg, ..., character.only = TRUE)
  }
  helpHtml <- function(topic, package) {
    h <- tryCatch(if (is.null(package)) do.call(utils::help, list(topic)) else do.call(utils::help, list(topic, package = package)), error = function(e) character(0))
    st$help <- unique(c(st$help, topic))
    if (!length(h)) { message("No documentation for ‘", topic, "’ in specified packages and libraries:\nyou could try ‘??", topic, "’"); return(invisible(NULL)) }
    tf <- tempfile(fileext = ".html")
    ok <- tryCatch({ tools::Rd2HTML(utils:::.getHelpFile(as.character(h)[1]), out = tf, package = basename(dirname(dirname(as.character(h)[1])))); TRUE }, error = function(e) FALSE)
    st$help_topic <- topic
    st$help_html <- if (ok) paste(readLines(tf, warn = FALSE), collapse = "\n") else paste0("<h3>", topic, "</h3><p>(help page could not be rendered)</p>")
    invisible(NULL)
  }
  fns$help <- function(topic, package = NULL, ...) {
    if (missing(topic)) return(invisible(NULL))
    t <- substitute(topic); t <- if (is.character(t)) t else deparse(t)
    p <- substitute(package); p <- if (is.null(p)) NULL else if (is.character(p)) p else deparse(p)
    helpHtml(t, p)
  }
  fns[["?"]] <- function(e1, e2) {
    t <- substitute(e1); pkg <- NULL
    if (is.call(t) && (identical(t[[1]], as.name("::")) || identical(t[[1]], as.name(":::")))) { pkg <- as.character(t[[2]]); t <- t[[3]] }
    t <- if (is.character(t)) t else deparse(t)
    helpHtml(t, pkg)
  }
  fns$View <- function(x, title) {
    nm <- if (missing(title)) paste(deparse(substitute(x)), collapse = " ") else title
    st$viewed <- unique(c(st$viewed, nm))
    if (identical(nm, "mpg")) st$looked <- TRUE
    d <- if (is.data.frame(x)) x else if (is.atomic(x)) { d <- data.frame(x); names(d) <- nm; d } else stop("View() needs a data frame or vector")
    st$view <- list(name = nm, data = fns$.sg_export(utils::head(d, 1000)))
    invisible(NULL)
  }
  exv <- function(v) {
    nm <- names(v)
    if (is.factor(v)) return(list(k = "vec", type = "integer", values = as.integer(v), levels = levels(v), names = nm))
    t <- typeof(v)
    if (!t %in% c("double", "integer", "logical", "character")) return(list(k = "vec", type = "character", values = as.character(v), names = nm))
    vals <- as.vector(unclass(v)); attributes(vals) <- NULL
    list(k = "vec", type = t, values = vals, names = nm)
  }
  lab <- function(q) tryCatch(rlang::as_label(q), error = function(e) paste(deparse(q), collapse = " "))
  fns$.sg_export <- function(x, depth = 0) {
    if (is.null(x)) return(list(k = "null"))
    if (inherits(x, "ggplot")) {
      m <- x$mapping
      layers <- lapply(unname(x$layers), function(l) {
        g <- tolower(sub("^Geom", "", class(l$geom)[1]))
        if (inherits(l$position, "PositionJitter") && g == "point") g <- "jitter"
        pr <- c(l$stat_params, l$aes_params, l$geom_params)
        pr <- pr[vapply(pr, function(p) (is.character(p) || is.numeric(p) || is.logical(p)) && length(p) == 1, logical(1))]
        list(geom = g, aes = lapply(l$mapping, lab), params = lapply(pr, as.character))
      })
      labs <- x$labels; labs <- labs[!vapply(labs, is.null, logical(1))]
      labs <- lapply(labs, function(s) paste(as.character(s), collapse = " "))
      fc <- class(x$facet)[1]
      facet <- if (fc == "FacetWrap") list(type = "wrap", vars = names(x$facet$params$facets))
               else if (fc == "FacetGrid") list(type = "grid", rows = names(x$facet$params$rows), cols = names(x$facet$params$cols))
               else NULL
      return(list(k = "gg", aes = lapply(m, lab), layers = layers, labs = labs, facet = facet))
    }
    if (is.data.frame(x)) {
      grp <- if (inherits(x, "grouped_df") && requireNamespace("dplyr", quietly = TRUE)) dplyr::group_vars(x) else character(0)
      rn <- attr(x, "row.names"); rn <- if (is.character(rn)) rn else NULL
      return(list(k = "df", names = names(x), nrow = nrow(x), tibble = inherits(x, "tbl_df"), groups = grp, rownames = rn,
                  cols = lapply(unname(as.list(x)), function(c) if (is.atomic(c)) exv(c) else exv(vapply(c, function(e) paste(format(e), collapse = " "), "")))))
    }
    if (is.function(x)) return(list(k = "closure", params = names(formals(x))))
    if (is.atomic(x)) return(exv(x))
    if (is.list(x) && depth < 2 && length(x) <= 50) return(list(k = "list", names = names(x), values = lapply(unname(x), fns$.sg_export, depth = depth + 1)))
    list(k = "other", cls = class(x))
  }
  isTop <- function(call) {
    if (is.null(call)) return(TRUE)
    d <- paste(deparse(call, nlines = 1), collapse = "")
    grepl("^(eval\\(\\.sg_e|withVisible\\(|withCallingHandlers\\(|doTryCatch\\(|tryCatch)", d)
  }
  fmtCnd <- function(e, kind) {
    msg <- conditionMessage(e); call <- conditionCall(e)
    if (kind == "Error" && inherits(e, "rlang_error")) {
      hdr <- tryCatch(rlang::format_error_call(call), error = function(x) NULL)
      return(if (is.null(hdr)) paste0("Error:\n", msg) else paste0("Error in ", hdr, ":\n", msg))
    }
    if (isTop(call)) return(paste0(kind, ": ", msg))
    dc <- paste(deparse(call, nlines = 1), collapse = "")
    paste0(if (kind == "Error") "Error in " else "In ", dc, " :", if (nchar(dc) + nchar(msg) > 58) "\n  " else " ", msg)
  }
  enc <- function(s) gsub("\n", "\002", paste(s, collapse = "\n"), fixed = TRUE)
  fns$.sg_run <- function(id, code, width = 80) {
    env <- fns$.sg_env(id)
    old <- options(width = max(20, min(200, width))); on.exit(options(old), add = TRUE)
    exprs <- tryCatch(parse(text = code, keep.source = TRUE), error = function(e) e)
    if (inherits(exprs, "error")) {
      cat("\001>", enc(code), "\n", sep = "")
      m <- sub("^<text>:[0-9]+:[0-9]+: ", "", conditionMessage(exprs))
      cat("\001E", enc(paste0("Error: ", m)), "\n", sep = "")
      return(invisible(FALSE))
    }
    srcs <- attr(exprs, "srcref")
    for (i in seq_along(exprs)) {
      .sg_e <- exprs[[i]]
      txt <- if (!is.null(srcs)) paste(as.character(srcs[[i]]), collapse = "\n") else paste(deparse(.sg_e), collapse = "\n")
      cat("\001>", enc(txt), "\n", sep = "")
      warned <- FALSE
      res <- tryCatch(withCallingHandlers({
          vis <- withVisible(eval(.sg_e, env))
          if (vis$visible) {
            v <- vis$value
            if (inherits(v, "ggplot")) { st$last_plot[[id]] <- v; st$plotted <- st$plotted + 1L }
            if (is.data.frame(v) && "manufacturer" %in% names(v)) st$looked <- TRUE
            if (isS4(v) && !inherits(v, "ggplot")) methods::show(v) else print(v)
          }
          vis
        },
        warning = function(w) { cat("\001W", enc(paste0("Warning message:\n", fmtCnd(w, "Warning"))), "\n", sep = ""); invokeRestart("muffleWarning") },
        message = function(m) { cat("\001M", enc(sub("\n$", "", conditionMessage(m))), "\n", sep = ""); invokeRestart("muffleMessage") }),
        error = function(e) e)
      if (inherits(res, "error")) {
        cat("\001E", enc(fmtCnd(res, "Error")), "\n", sep = "")
        return(invisible(FALSE))
      }
      st$last[[id]] <- list(res$value)
      if ("mpg" %in% all.names(.sg_e)) st$looked <- TRUE
    }
    invisible(TRUE)
  }
  fns$.sg_summary <- function(x) {
    if (is.data.frame(x)) return(paste0(nrow(x), " obs. of ", ncol(x), " variable", if (ncol(x) == 1) "" else "s",
      if (inherits(x, "grouped_df")) paste0(" (grouped by ", paste(dplyr::group_vars(x), collapse = ", "), ")") else ""))
    if (is.function(x)) return(paste0("function (", paste(names(formals(x)), collapse = ", "), ")"))
    if (inherits(x, "ggplot")) return("a ggplot object")
    s <- tryCatch(utils::capture.output(utils::str(x, max.level = 0, give.attr = FALSE, vec.len = 2)), error = function(e) class(x)[1])
    s <- trimws(paste(s, collapse = " ")); if (nchar(s) > 90) paste0(substr(s, 1, 88), " ...") else s
  }
  fns$.sg_snapshot <- function(id) {
    env <- fns$.sg_env(id)
    nms <- sort(ls(env))
    vars <- lapply(nms, function(n) { v <- get(n, envir = env)
      list(name = n, group = if (is.data.frame(v)) "Data" else if (is.function(v)) "Functions" else "Values",
           summary = fns$.sg_summary(v),
           value = if (is.data.frame(v) && nrow(v) > 5000) list(k = "other", cls = class(v)) else fns$.sg_export(v)) })
    last <- st$last[[id]]
    out <- list(vars = vars, last = if (is.null(last)) list(k = "none") else fns$.sg_export(last[[1]]),
                lastPlot = if (is.null(st$last_plot[[id]])) list(k = "none") else fns$.sg_export(st$last_plot[[id]]),
                flags = list(libs = st$libs, help = st$help, viewed = st$viewed, looked = st$looked, plotted = st$plotted,
                             attached = .packages()),
                help = if (is.null(st$help_html)) NULL else list(topic = st$help_topic, html = st$help_html),
                view = st$view)
    st$help_html <- NULL; st$view <- NULL
    out
  }
  fns$.sg_ref <- function(code) {
    env <- new.env(parent = globalenv()); last <- NULL
    old_st <- as.list(st)
    for (e in parse(text = code, keep.source = FALSE)) last <- withVisible(eval(e, env))$value
    for (n in c("libs", "help", "viewed", "looked", "plotted", "help_html", "view")) assign(n, old_st[[n]], envir = st)
    nms <- ls(env)
    list(vars = lapply(nms, function(n) list(name = n, value = fns$.sg_export(get(n, envir = env)))), last = fns$.sg_export(last))
  }
  fns$.sg_call <- function(id, fname, args) {
    f <- get0(fname, envir = fns$.sg_env(id), mode = "function")
    if (is.null(f)) return(list(k = "error", msg = paste0("could not find function \"", fname, "\"")))
    r <- tryCatch(do.call(f, args), error = function(e) e)
    if (inherits(r, "error")) list(k = "error", msg = conditionMessage(r)) else fns$.sg_export(r)
  }
  fns$.sg_installed <- function(p) vapply(p, function(x) nzchar(system.file(package = x)), logical(1))
  for (n in names(fns)) { f <- fns[[n]]; assign(n, f, envir = sg) }
  invisible(NULL)
})`;

  /* ---------- conversion of webR toJs() output into plain JS ---------- */
  function plain(o) {
    if (!o || typeof o !== 'object') return o;
    if (o.type === 'null') return null;
    if (o.type === 'list') {
      const vals = (o.values || []).map(plain);
      if (o.names && o.names.length && o.names.some(n => n)) { const r = {}; o.names.forEach((n, i) => { r[n] = vals[i]; }); r.__names = o.names; return r; }
      return vals;
    }
    return { rtype: o.type, values: o.values || [], names: o.names || null };
  }

  async function loadModule() {
    try { return await import(BASE + 'webr.mjs'); }
    catch (e) { throw new Error('Could not download webR from ' + BASE + ' (' + (e && e.message || e) + ')'); }
  }
  function start() {
    if (webR && !starting) return Promise.resolve();
    if (starting) return starting;
    if (!supported()) return Promise.reject(new Error('This browser lacks WebAssembly / Web Workers.'));
    const myGen = ++gen;
    starting = (async () => {
      emit('download', 'Downloading R… ' + SIZE_HINT + ', first time only, cached afterwards');
      const mod = await loadModule();
      const w = new mod.WebR({ baseUrl: BASE, channelType: mod.ChannelType.PostMessage, interactive: false });
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('webR start timed out (2 min)')), 120000));
      await Promise.race([w.init(), timeout]);
      if (myGen !== gen) { try { w.close(); } catch (e) { /* ignore */ } throw new Error('restarted'); }
      emit('init', 'Starting R…');
      await w.evalRVoid(BOOT);
      await w.evalRVoid('options(warn = 1, cli.num_colors = 1, crayon.enabled = FALSE, pillar.subtle = FALSE, cli.unicode = TRUE, dplyr.summarise.inform = TRUE)');
      webR = w;
      rver = await w.evalRString('R.version.string');
      emit('ready', readyText());
    })();
    starting.then(() => { starting = null; }, e => { starting = null; webR = null; emit('error', 'Real R failed to start: ' + (e && e.message || e)); });
    return starting;
  }
  /** serialise every R interaction (one worker, no interrupt) */
  function enqueue(fn) {
    const p = queue.then(async () => { await start(); busy++; try { return await fn(webR); } finally { busy--; } });
    queue = p.catch(() => {});
    return p;
  }
  async function toPlain(w, code) {
    const sh = await new w.Shelter();
    try { const r = await sh.evalR(code); return plain(await r.toJs()); }
    finally { sh.purge(); }
  }
  const rStr = s => JSON.stringify(String(s));

  async function ensurePkgs(pkgs, onNote) {
    pkgs = Array.from(new Set(pkgs || [])).filter(p => !installed.has(p));
    if (!pkgs.length) return { missing: [] };
    return enqueue(async w => {
      const have = plain(await (await w.evalR('.sg_installed(c(' + pkgs.map(rStr).join(',') + '))')).toJs());
      const need = pkgs.filter((p, i) => !have.values[i]);
      pkgs.filter((p, i) => have.values[i]).forEach(p => installed.add(p));
      const missing = [];
      for (const p of need) {
        if (unavailable.has(p)) { missing.push(p); continue; }
        emit('install', 'installing ' + p + '…');
        if (onNote) onNote('installing ' + p + ' (and its dependencies) from repo.r-wasm.org…');
        try { await w.installPackages([p], { quiet: true }); } catch (e) { /* checked below */ }
        const ok = plain(await (await w.evalR('.sg_installed(' + rStr(p) + ')')).toJs()).values[0];
        if (ok) installed.add(p); else { unavailable.add(p); missing.push(p); }
      }
      emit('ready', readyText());
      return { missing };
    });
  }

  /** run learner code in the mount's own environment; returns console lines + plot images */
  function run(id, code, o) {
    o = o || {};
    return enqueue(async w => {
      emit('busy', 'R is running… (no interrupt: Restart R stops it)');
      const sh = await new w.Shelter();
      try {
        const cap = await sh.captureR('.sg_run(' + rStr(id) + ', ' + rStr(code) + ', ' + (o.width | 0 || 80) + ')', {
          withAutoprint: false, captureStreams: true, captureConditions: true, throwJsException: false,
          captureGraphics: { width: Math.max(200, Math.round(o.plotW || 520)), height: Math.max(160, Math.round(o.plotH || 320)), bg: 'white', pointsize: 12 }
        });
        const out = []; let error = false;
        const push = (cls, text) => { const last = out[out.length - 1]; if (last && last.cls === cls && cls === 'out') last.text += '\n' + text; else out.push({ cls, text }); };
        for (const e of cap.output) {
          if (e.type === 'stdout' || e.type === 'stderr') {
            String(e.data).split('\n').forEach(line => {
              if (line.charCodeAt(0) === 1) {
                const tag = line[1], body = line.slice(2).replace(/\u0002/g, '\n');
                if (tag === '>') push('echo', body.split('\n').map((l, i) => (i ? '+ ' : '> ') + l).join('\n'));
                else if (tag === 'E') { push('err', body); error = true; }
                else if (tag === 'W') push('warn', body);
                else if (tag === 'M') push('msg', body);
              } else push(e.type === 'stderr' ? 'err' : 'out', line);
            });
          } else if (e.type === 'error') { error = true; push('err', 'Error: internal webR error'); }
        }
        return { out, images: cap.images || [], error };
      } finally {
        sh.purge();
        emit('ready', readyText());
      }
    });
  }
  const snapshot = id => enqueue(w => toPlain(w, '.sg_snapshot(' + rStr(id) + ')'));
  const ref = code => enqueue(w => toPlain(w, '.sg_ref(' + rStr(code) + ')'));
  const call = (id, fname, argsR) => enqueue(w => toPlain(w, '.sg_call(' + rStr(id) + ', ' + rStr(fname) + ', list(' + argsR.join(', ') + '))'));
  const resetEnv = id => webR ? enqueue(w => w.evalRVoid('.sg_reset(' + rStr(id) + ')')) : Promise.resolve();
  const evalQuiet = code => enqueue(w => w.evalRVoid(code));

  function restart() {
    const old = webR; webR = null; starting = null; gen++;
    installed.clear(); unavailable.clear();
    queue = Promise.resolve(); busy = 0;
    if (old) { try { old.close(); } catch (e) { /* ignore */ } }
    emit('restart', 'Restarting R…');
    return start();
  }

  SG.webr = {
    VERSION, BASE, SIZE_HINT,
    supported, start, restart, ensurePkgs, run, snapshot, ref, call, resetEnv, evalQuiet,
    get ready() { return !!webR && !starting; },
    get busy() { return busy > 0; },
    get generation() { return gen; },
    status: () => status,
    isUnavailable: p => unavailable.has(p),
    onStatus(cb) { listeners.add(cb); return () => listeners.delete(cb); }
  };
})();
