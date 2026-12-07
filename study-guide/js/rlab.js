/* rlab.js — "R Lab": an RStudio-style practice console with live validation for the study guide.
   Pure-JS mini R interpreter for the course subset (vectors, data frames, functions, control flow, dplyr, ggplot2).
   No network, no external libs (works under a strict CSP). Defines SG.rlab = { mount(el, opts), exercises } only.
   Optional "Real R (webR)" engine: js/webr-engine.js is loaded lazily ONLY when the learner switches the engine
   (fetches webR from the official r-wasm CDN). Default engine stays the built-in "Quick" interpreter. */
(function () {
  'use strict';
  if (typeof SG === 'undefined') return;
  /* ggplot2::mpg (234 x 11) and datasets::mtcars (32 x 11), extracted from the plotnine 0.15.9 wheel (plotnine/data/*.csv). Rows separated by |, fields by ; */
  const MPG_CSV = "audi;a4;1.8;1999;4;auto(l5);f;18;29;p;compact|audi;a4;1.8;1999;4;manual(m5);f;21;29;p;compact|audi;a4;2;2008;4;manual(m6);f;20;31;p;compact|audi;a4;2;2008;4;auto(av);f;21;30;p;compact|audi;a4;2.8;1999;6;auto(l5);f;16;26;p;compact|audi;a4;2.8;1999;6;manual(m5);f;18;26;p;compact|audi;a4;3.1;2008;6;auto(av);f;18;27;p;compact|audi;a4 quattro;1.8;1999;4;manual(m5);4;18;26;p;compact|audi;a4 quattro;1.8;1999;4;auto(l5);4;16;25;p;compact|audi;a4 quattro;2;2008;4;manual(m6);4;20;28;p;compact|audi;a4 quattro;2;2008;4;auto(s6);4;19;27;p;compact|audi;a4 quattro;2.8;1999;6;auto(l5);4;15;25;p;compact|audi;a4 quattro;2.8;1999;6;manual(m5);4;17;25;p;compact|audi;a4 quattro;3.1;2008;6;auto(s6);4;17;25;p;compact|audi;a4 quattro;3.1;2008;6;manual(m6);4;15;25;p;compact|audi;a6 quattro;2.8;1999;6;auto(l5);4;15;24;p;midsize|audi;a6 quattro;3.1;2008;6;auto(s6);4;17;25;p;midsize|audi;a6 quattro;4.2;2008;8;auto(s6);4;16;23;p;midsize|chevrolet;c1500 suburban 2wd;5.3;2008;8;auto(l4);r;14;20;r;suv|chevrolet;c1500 suburban 2wd;5.3;2008;8;auto(l4);r;11;15;e;suv|chevrolet;c1500 suburban 2wd;5.3;2008;8;auto(l4);r;14;20;r;suv|chevrolet;c1500 suburban 2wd;5.7;1999;8;auto(l4);r;13;17;r;suv|chevrolet;c1500 suburban 2wd;6;2008;8;auto(l4);r;12;17;r;suv|chevrolet;corvette;5.7;1999;8;manual(m6);r;16;26;p;2seater|chevrolet;corvette;5.7;1999;8;auto(l4);r;15;23;p;2seater|chevrolet;corvette;6.2;2008;8;manual(m6);r;16;26;p;2seater|chevrolet;corvette;6.2;2008;8;auto(s6);r;15;25;p;2seater|chevrolet;corvette;7;2008;8;manual(m6);r;15;24;p;2seater|chevrolet;k1500 tahoe 4wd;5.3;2008;8;auto(l4);4;14;19;r;suv|chevrolet;k1500 tahoe 4wd;5.3;2008;8;auto(l4);4;11;14;e;suv|chevrolet;k1500 tahoe 4wd;5.7;1999;8;auto(l4);4;11;15;r;suv|chevrolet;k1500 tahoe 4wd;6.5;1999;8;auto(l4);4;14;17;d;suv|chevrolet;malibu;2.4;1999;4;auto(l4);f;19;27;r;midsize|chevrolet;malibu;2.4;2008;4;auto(l4);f;22;30;r;midsize|chevrolet;malibu;3.1;1999;6;auto(l4);f;18;26;r;midsize|chevrolet;malibu;3.5;2008;6;auto(l4);f;18;29;r;midsize|chevrolet;malibu;3.6;2008;6;auto(s6);f;17;26;r;midsize|dodge;caravan 2wd;2.4;1999;4;auto(l3);f;18;24;r;minivan|dodge;caravan 2wd;3;1999;6;auto(l4);f;17;24;r;minivan|dodge;caravan 2wd;3.3;1999;6;auto(l4);f;16;22;r;minivan|dodge;caravan 2wd;3.3;1999;6;auto(l4);f;16;22;r;minivan|dodge;caravan 2wd;3.3;2008;6;auto(l4);f;17;24;r;minivan|dodge;caravan 2wd;3.3;2008;6;auto(l4);f;17;24;r;minivan|dodge;caravan 2wd;3.3;2008;6;auto(l4);f;11;17;e;minivan|dodge;caravan 2wd;3.8;1999;6;auto(l4);f;15;22;r;minivan|dodge;caravan 2wd;3.8;1999;6;auto(l4);f;15;21;r;minivan|dodge;caravan 2wd;3.8;2008;6;auto(l6);f;16;23;r;minivan|dodge;caravan 2wd;4;2008;6;auto(l6);f;16;23;r;minivan|dodge;dakota pickup 4wd;3.7;2008;6;manual(m6);4;15;19;r;pickup|dodge;dakota pickup 4wd;3.7;2008;6;auto(l4);4;14;18;r;pickup|dodge;dakota pickup 4wd;3.9;1999;6;auto(l4);4;13;17;r;pickup|dodge;dakota pickup 4wd;3.9;1999;6;manual(m5);4;14;17;r;pickup|dodge;dakota pickup 4wd;4.7;2008;8;auto(l5);4;14;19;r;pickup|dodge;dakota pickup 4wd;4.7;2008;8;auto(l5);4;14;19;r;pickup|dodge;dakota pickup 4wd;4.7;2008;8;auto(l5);4;9;12;e;pickup|dodge;dakota pickup 4wd;5.2;1999;8;manual(m5);4;11;17;r;pickup|dodge;dakota pickup 4wd;5.2;1999;8;auto(l4);4;11;15;r;pickup|dodge;durango 4wd;3.9;1999;6;auto(l4);4;13;17;r;suv|dodge;durango 4wd;4.7;2008;8;auto(l5);4;13;17;r;suv|dodge;durango 4wd;4.7;2008;8;auto(l5);4;9;12;e;suv|dodge;durango 4wd;4.7;2008;8;auto(l5);4;13;17;r;suv|dodge;durango 4wd;5.2;1999;8;auto(l4);4;11;16;r;suv|dodge;durango 4wd;5.7;2008;8;auto(l5);4;13;18;r;suv|dodge;durango 4wd;5.9;1999;8;auto(l4);4;11;15;r;suv|dodge;ram 1500 pickup 4wd;4.7;2008;8;manual(m6);4;12;16;r;pickup|dodge;ram 1500 pickup 4wd;4.7;2008;8;auto(l5);4;9;12;e;pickup|dodge;ram 1500 pickup 4wd;4.7;2008;8;auto(l5);4;13;17;r;pickup|dodge;ram 1500 pickup 4wd;4.7;2008;8;auto(l5);4;13;17;r;pickup|dodge;ram 1500 pickup 4wd;4.7;2008;8;manual(m6);4;12;16;r;pickup|dodge;ram 1500 pickup 4wd;4.7;2008;8;manual(m6);4;9;12;e;pickup|dodge;ram 1500 pickup 4wd;5.2;1999;8;auto(l4);4;11;15;r;pickup|dodge;ram 1500 pickup 4wd;5.2;1999;8;manual(m5);4;11;16;r;pickup|dodge;ram 1500 pickup 4wd;5.7;2008;8;auto(l5);4;13;17;r;pickup|dodge;ram 1500 pickup 4wd;5.9;1999;8;auto(l4);4;11;15;r;pickup|ford;expedition 2wd;4.6;1999;8;auto(l4);r;11;17;r;suv|ford;expedition 2wd;5.4;1999;8;auto(l4);r;11;17;r;suv|ford;expedition 2wd;5.4;2008;8;auto(l6);r;12;18;r;suv|ford;explorer 4wd;4;1999;6;auto(l5);4;14;17;r;suv|ford;explorer 4wd;4;1999;6;manual(m5);4;15;19;r;suv|ford;explorer 4wd;4;1999;6;auto(l5);4;14;17;r;suv|ford;explorer 4wd;4;2008;6;auto(l5);4;13;19;r;suv|ford;explorer 4wd;4.6;2008;8;auto(l6);4;13;19;r;suv|ford;explorer 4wd;5;1999;8;auto(l4);4;13;17;r;suv|ford;f150 pickup 4wd;4.2;1999;6;auto(l4);4;14;17;r;pickup|ford;f150 pickup 4wd;4.2;1999;6;manual(m5);4;14;17;r;pickup|ford;f150 pickup 4wd;4.6;1999;8;manual(m5);4;13;16;r;pickup|ford;f150 pickup 4wd;4.6;1999;8;auto(l4);4;13;16;r;pickup|ford;f150 pickup 4wd;4.6;2008;8;auto(l4);4;13;17;r;pickup|ford;f150 pickup 4wd;5.4;1999;8;auto(l4);4;11;15;r;pickup|ford;f150 pickup 4wd;5.4;2008;8;auto(l4);4;13;17;r;pickup|ford;mustang;3.8;1999;6;manual(m5);r;18;26;r;subcompact|ford;mustang;3.8;1999;6;auto(l4);r;18;25;r;subcompact|ford;mustang;4;2008;6;manual(m5);r;17;26;r;subcompact|ford;mustang;4;2008;6;auto(l5);r;16;24;r;subcompact|ford;mustang;4.6;1999;8;auto(l4);r;15;21;r;subcompact|ford;mustang;4.6;1999;8;manual(m5);r;15;22;r;subcompact|ford;mustang;4.6;2008;8;manual(m5);r;15;23;r;subcompact|ford;mustang;4.6;2008;8;auto(l5);r;15;22;r;subcompact|ford;mustang;5.4;2008;8;manual(m6);r;14;20;p;subcompact|honda;civic;1.6;1999;4;manual(m5);f;28;33;r;subcompact|honda;civic;1.6;1999;4;auto(l4);f;24;32;r;subcompact|honda;civic;1.6;1999;4;manual(m5);f;25;32;r;subcompact|honda;civic;1.6;1999;4;manual(m5);f;23;29;p;subcompact|honda;civic;1.6;1999;4;auto(l4);f;24;32;r;subcompact|honda;civic;1.8;2008;4;manual(m5);f;26;34;r;subcompact|honda;civic;1.8;2008;4;auto(l5);f;25;36;r;subcompact|honda;civic;1.8;2008;4;auto(l5);f;24;36;c;subcompact|honda;civic;2;2008;4;manual(m6);f;21;29;p;subcompact|hyundai;sonata;2.4;1999;4;auto(l4);f;18;26;r;midsize|hyundai;sonata;2.4;1999;4;manual(m5);f;18;27;r;midsize|hyundai;sonata;2.4;2008;4;auto(l4);f;21;30;r;midsize|hyundai;sonata;2.4;2008;4;manual(m5);f;21;31;r;midsize|hyundai;sonata;2.5;1999;6;auto(l4);f;18;26;r;midsize|hyundai;sonata;2.5;1999;6;manual(m5);f;18;26;r;midsize|hyundai;sonata;3.3;2008;6;auto(l5);f;19;28;r;midsize|hyundai;tiburon;2;1999;4;auto(l4);f;19;26;r;subcompact|hyundai;tiburon;2;1999;4;manual(m5);f;19;29;r;subcompact|hyundai;tiburon;2;2008;4;manual(m5);f;20;28;r;subcompact|hyundai;tiburon;2;2008;4;auto(l4);f;20;27;r;subcompact|hyundai;tiburon;2.7;2008;6;auto(l4);f;17;24;r;subcompact|hyundai;tiburon;2.7;2008;6;manual(m6);f;16;24;r;subcompact|hyundai;tiburon;2.7;2008;6;manual(m5);f;17;24;r;subcompact|jeep;grand cherokee 4wd;3;2008;6;auto(l5);4;17;22;d;suv|jeep;grand cherokee 4wd;3.7;2008;6;auto(l5);4;15;19;r;suv|jeep;grand cherokee 4wd;4;1999;6;auto(l4);4;15;20;r;suv|jeep;grand cherokee 4wd;4.7;1999;8;auto(l4);4;14;17;r;suv|jeep;grand cherokee 4wd;4.7;2008;8;auto(l5);4;9;12;e;suv|jeep;grand cherokee 4wd;4.7;2008;8;auto(l5);4;14;19;r;suv|jeep;grand cherokee 4wd;5.7;2008;8;auto(l5);4;13;18;r;suv|jeep;grand cherokee 4wd;6.1;2008;8;auto(l5);4;11;14;p;suv|land rover;range rover;4;1999;8;auto(l4);4;11;15;p;suv|land rover;range rover;4.2;2008;8;auto(s6);4;12;18;r;suv|land rover;range rover;4.4;2008;8;auto(s6);4;12;18;r;suv|land rover;range rover;4.6;1999;8;auto(l4);4;11;15;p;suv|lincoln;navigator 2wd;5.4;1999;8;auto(l4);r;11;17;r;suv|lincoln;navigator 2wd;5.4;1999;8;auto(l4);r;11;16;p;suv|lincoln;navigator 2wd;5.4;2008;8;auto(l6);r;12;18;r;suv|mercury;mountaineer 4wd;4;1999;6;auto(l5);4;14;17;r;suv|mercury;mountaineer 4wd;4;2008;6;auto(l5);4;13;19;r;suv|mercury;mountaineer 4wd;4.6;2008;8;auto(l6);4;13;19;r;suv|mercury;mountaineer 4wd;5;1999;8;auto(l4);4;13;17;r;suv|nissan;altima;2.4;1999;4;manual(m5);f;21;29;r;compact|nissan;altima;2.4;1999;4;auto(l4);f;19;27;r;compact|nissan;altima;2.5;2008;4;auto(av);f;23;31;r;midsize|nissan;altima;2.5;2008;4;manual(m6);f;23;32;r;midsize|nissan;altima;3.5;2008;6;manual(m6);f;19;27;p;midsize|nissan;altima;3.5;2008;6;auto(av);f;19;26;p;midsize|nissan;maxima;3;1999;6;auto(l4);f;18;26;r;midsize|nissan;maxima;3;1999;6;manual(m5);f;19;25;r;midsize|nissan;maxima;3.5;2008;6;auto(av);f;19;25;p;midsize|nissan;pathfinder 4wd;3.3;1999;6;auto(l4);4;14;17;r;suv|nissan;pathfinder 4wd;3.3;1999;6;manual(m5);4;15;17;r;suv|nissan;pathfinder 4wd;4;2008;6;auto(l5);4;14;20;p;suv|nissan;pathfinder 4wd;5.6;2008;8;auto(s5);4;12;18;p;suv|pontiac;grand prix;3.1;1999;6;auto(l4);f;18;26;r;midsize|pontiac;grand prix;3.8;1999;6;auto(l4);f;16;26;p;midsize|pontiac;grand prix;3.8;1999;6;auto(l4);f;17;27;r;midsize|pontiac;grand prix;3.8;2008;6;auto(l4);f;18;28;r;midsize|pontiac;grand prix;5.3;2008;8;auto(s4);f;16;25;p;midsize|subaru;forester awd;2.5;1999;4;manual(m5);4;18;25;r;suv|subaru;forester awd;2.5;1999;4;auto(l4);4;18;24;r;suv|subaru;forester awd;2.5;2008;4;manual(m5);4;20;27;r;suv|subaru;forester awd;2.5;2008;4;manual(m5);4;19;25;p;suv|subaru;forester awd;2.5;2008;4;auto(l4);4;20;26;r;suv|subaru;forester awd;2.5;2008;4;auto(l4);4;18;23;p;suv|subaru;impreza awd;2.2;1999;4;auto(l4);4;21;26;r;subcompact|subaru;impreza awd;2.2;1999;4;manual(m5);4;19;26;r;subcompact|subaru;impreza awd;2.5;1999;4;manual(m5);4;19;26;r;subcompact|subaru;impreza awd;2.5;1999;4;auto(l4);4;19;26;r;subcompact|subaru;impreza awd;2.5;2008;4;auto(s4);4;20;25;p;compact|subaru;impreza awd;2.5;2008;4;auto(s4);4;20;27;r;compact|subaru;impreza awd;2.5;2008;4;manual(m5);4;19;25;p;compact|subaru;impreza awd;2.5;2008;4;manual(m5);4;20;27;r;compact|toyota;4runner 4wd;2.7;1999;4;manual(m5);4;15;20;r;suv|toyota;4runner 4wd;2.7;1999;4;auto(l4);4;16;20;r;suv|toyota;4runner 4wd;3.4;1999;6;auto(l4);4;15;19;r;suv|toyota;4runner 4wd;3.4;1999;6;manual(m5);4;15;17;r;suv|toyota;4runner 4wd;4;2008;6;auto(l5);4;16;20;r;suv|toyota;4runner 4wd;4.7;2008;8;auto(l5);4;14;17;r;suv|toyota;camry;2.2;1999;4;manual(m5);f;21;29;r;midsize|toyota;camry;2.2;1999;4;auto(l4);f;21;27;r;midsize|toyota;camry;2.4;2008;4;manual(m5);f;21;31;r;midsize|toyota;camry;2.4;2008;4;auto(l5);f;21;31;r;midsize|toyota;camry;3;1999;6;auto(l4);f;18;26;r;midsize|toyota;camry;3;1999;6;manual(m5);f;18;26;r;midsize|toyota;camry;3.5;2008;6;auto(s6);f;19;28;r;midsize|toyota;camry solara;2.2;1999;4;auto(l4);f;21;27;r;compact|toyota;camry solara;2.2;1999;4;manual(m5);f;21;29;r;compact|toyota;camry solara;2.4;2008;4;manual(m5);f;21;31;r;compact|toyota;camry solara;2.4;2008;4;auto(s5);f;22;31;r;compact|toyota;camry solara;3;1999;6;auto(l4);f;18;26;r;compact|toyota;camry solara;3;1999;6;manual(m5);f;18;26;r;compact|toyota;camry solara;3.3;2008;6;auto(s5);f;18;27;r;compact|toyota;corolla;1.8;1999;4;auto(l3);f;24;30;r;compact|toyota;corolla;1.8;1999;4;auto(l4);f;24;33;r;compact|toyota;corolla;1.8;1999;4;manual(m5);f;26;35;r;compact|toyota;corolla;1.8;2008;4;manual(m5);f;28;37;r;compact|toyota;corolla;1.8;2008;4;auto(l4);f;26;35;r;compact|toyota;land cruiser wagon 4wd;4.7;1999;8;auto(l4);4;11;15;r;suv|toyota;land cruiser wagon 4wd;5.7;2008;8;auto(s6);4;13;18;r;suv|toyota;toyota tacoma 4wd;2.7;1999;4;manual(m5);4;15;20;r;pickup|toyota;toyota tacoma 4wd;2.7;1999;4;auto(l4);4;16;20;r;pickup|toyota;toyota tacoma 4wd;2.7;2008;4;manual(m5);4;17;22;r;pickup|toyota;toyota tacoma 4wd;3.4;1999;6;manual(m5);4;15;17;r;pickup|toyota;toyota tacoma 4wd;3.4;1999;6;auto(l4);4;15;19;r;pickup|toyota;toyota tacoma 4wd;4;2008;6;manual(m6);4;15;18;r;pickup|toyota;toyota tacoma 4wd;4;2008;6;auto(l5);4;16;20;r;pickup|volkswagen;gti;2;1999;4;manual(m5);f;21;29;r;compact|volkswagen;gti;2;1999;4;auto(l4);f;19;26;r;compact|volkswagen;gti;2;2008;4;manual(m6);f;21;29;p;compact|volkswagen;gti;2;2008;4;auto(s6);f;22;29;p;compact|volkswagen;gti;2.8;1999;6;manual(m5);f;17;24;r;compact|volkswagen;jetta;1.9;1999;4;manual(m5);f;33;44;d;compact|volkswagen;jetta;2;1999;4;manual(m5);f;21;29;r;compact|volkswagen;jetta;2;1999;4;auto(l4);f;19;26;r;compact|volkswagen;jetta;2;2008;4;auto(s6);f;22;29;p;compact|volkswagen;jetta;2;2008;4;manual(m6);f;21;29;p;compact|volkswagen;jetta;2.5;2008;5;auto(s6);f;21;29;r;compact|volkswagen;jetta;2.5;2008;5;manual(m5);f;21;29;r;compact|volkswagen;jetta;2.8;1999;6;auto(l4);f;16;23;r;compact|volkswagen;jetta;2.8;1999;6;manual(m5);f;17;24;r;compact|volkswagen;new beetle;1.9;1999;4;manual(m5);f;35;44;d;subcompact|volkswagen;new beetle;1.9;1999;4;auto(l4);f;29;41;d;subcompact|volkswagen;new beetle;2;1999;4;manual(m5);f;21;29;r;subcompact|volkswagen;new beetle;2;1999;4;auto(l4);f;19;26;r;subcompact|volkswagen;new beetle;2.5;2008;5;manual(m5);f;20;28;r;subcompact|volkswagen;new beetle;2.5;2008;5;auto(s6);f;20;29;r;subcompact|volkswagen;passat;1.8;1999;4;manual(m5);f;21;29;p;midsize|volkswagen;passat;1.8;1999;4;auto(l5);f;18;29;p;midsize|volkswagen;passat;2;2008;4;auto(s6);f;19;28;p;midsize|volkswagen;passat;2;2008;4;manual(m6);f;21;29;p;midsize|volkswagen;passat;2.8;1999;6;auto(l5);f;16;26;p;midsize|volkswagen;passat;2.8;1999;6;manual(m5);f;18;26;p;midsize|volkswagen;passat;3.6;2008;6;auto(s6);f;17;26;p;midsize";
  const MTCARS_CSV = "Mazda RX4;21;6;160;110;3.9;2.62;16.46;0;1;4;4|Mazda RX4 Wag;21;6;160;110;3.9;2.875;17.02;0;1;4;4|Datsun 710;22.8;4;108;93;3.85;2.32;18.61;1;1;4;1|Hornet 4 Drive;21.4;6;258;110;3.08;3.215;19.44;1;0;3;1|Hornet Sportabout;18.7;8;360;175;3.15;3.44;17.02;0;0;3;2|Valiant;18.1;6;225;105;2.76;3.46;20.22;1;0;3;1|Duster 360;14.3;8;360;245;3.21;3.57;15.84;0;0;3;4|Merc 240D;24.4;4;146.7;62;3.69;3.19;20;1;0;4;2|Merc 230;22.8;4;140.8;95;3.92;3.15;22.9;1;0;4;2|Merc 280;19.2;6;167.6;123;3.92;3.44;18.3;1;0;4;4|Merc 280C;17.8;6;167.6;123;3.92;3.44;18.9;1;0;4;4|Merc 450SE;16.4;8;275.8;180;3.07;4.07;17.4;0;0;3;3|Merc 450SL;17.3;8;275.8;180;3.07;3.73;17.6;0;0;3;3|Merc 450SLC;15.2;8;275.8;180;3.07;3.78;18;0;0;3;3|Cadillac Fleetwood;10.4;8;472;205;2.93;5.25;17.98;0;0;3;4|Lincoln Continental;10.4;8;460;215;3;5.424;17.82;0;0;3;4|Chrysler Imperial;14.7;8;440;230;3.23;5.345;17.42;0;0;3;4|Fiat 128;32.4;4;78.7;66;4.08;2.2;19.47;1;1;4;1|Honda Civic;30.4;4;75.7;52;4.93;1.615;18.52;1;1;4;2|Toyota Corolla;33.9;4;71.1;65;4.22;1.835;19.9;1;1;4;1|Toyota Corona;21.5;4;120.1;97;3.7;2.465;20.01;1;0;3;1|Dodge Challenger;15.5;8;318;150;2.76;3.52;16.87;0;0;3;2|AMC Javelin;15.2;8;304;150;3.15;3.435;17.3;0;0;3;2|Camaro Z28;13.3;8;350;245;3.73;3.84;15.41;0;0;3;4|Pontiac Firebird;19.2;8;400;175;3.08;3.845;17.05;0;0;3;2|Fiat X1-9;27.3;4;79;66;4.08;1.935;18.9;1;1;4;1|Porsche 914-2;26;4;120.3;91;4.43;2.14;16.7;0;1;5;2|Lotus Europa;30.4;4;95.1;113;3.77;1.513;16.9;1;1;5;2|Ford Pantera L;15.8;8;351;264;4.22;3.17;14.5;0;1;5;4|Ferrari Dino;19.7;6;145;175;3.62;2.77;15.5;0;1;5;6|Maserati Bora;15;8;301;335;3.54;3.57;14.6;0;1;5;8|Volvo 142E;21.4;4;121;109;4.11;2.78;18.6;1;1;4;2";
  /* =====================================================================
     1. Values, errors, environments
     ===================================================================== */
  const NULLV = { t: 'null' };
  class RError extends Error { constructor(msg, call) { super(msg); this.rcall = call || null; } }
  class Signal { constructor(kind, value) { this.kind = kind; this.value = value; } }
  const rerr = (msg, call) => { throw new RError(msg, call); };
  const unsupported = name => rerr('could not find function "' + name + '" (not supported in this practice console — try it in real RStudio)');

  const mk = (type, v, extra) => Object.assign({ t: 'vec', type, v }, extra || {});
  const dbl = v => mk('double', v), int = v => mk('integer', v), chr = v => mk('character', v), lgl = v => mk('logical', v);
  const isVec = x => x && x.t === 'vec';
  const isFactor = x => isVec(x) && !!x.levels;
  const isDF = x => x && x.t === 'df';
  const isList = x => x && x.t === 'list';
  const isFn = x => x && (x.t === 'closure' || x.t === 'builtin');
  const RANK = { logical: 0, integer: 1, double: 2, character: 3 };
  const len = x => !x ? 0 : x.t === 'vec' ? x.v.length : x.t === 'list' ? x.v.length : x.t === 'df' ? x.names.length : x.t === 'null' ? 0 : 1;

  class Env {
    constructor(parent) { this.vars = new Map(); this.parent = parent || null; }
    get(n) { let e = this; while (e) { if (e.vars.has(n)) return e.vars.get(n); e = e.parent; } return undefined; }
    getFn(n) { let e = this; while (e) { if (e.vars.has(n) && isFn(e.vars.get(n))) return e.vars.get(n); e = e.parent; } return undefined; }
    set(n, v) { this.vars.set(n, v); }
    setSuper(n, v) { let e = this.parent; while (e) { if (e.vars.has(n) || !e.parent) { e.vars.set(n, v); return; } e = e.parent; } }
  }

  /* ---------- coercion ---------- */
  function numStr(x) { // as.character for doubles: up to 15 significant digits
    if (x === null) return null;
    if (Number.isNaN(x)) return 'NaN'; if (x === Infinity) return 'Inf'; if (x === -Infinity) return '-Inf';
    const s = String(+x.toPrecision(15));
    return s.includes('e') ? s.replace(/e([+-])(\d)$/, 'e$10$2') : s;
  }
  function asStrs(x) {
    if (!x || x.t === 'null') return [];
    if (x.t === 'list') return x.v.map(e => asStrs(e)[0] ?? null);
    if (x.t !== 'vec') rerr('cannot coerce type \'' + rtypeof(x) + '\' to vector of type \'character\'');
    if (x.levels) return x.v.map(c => c === null ? null : x.levels[c - 1]);
    if (x.type === 'character') return x.v.slice();
    if (x.type === 'logical') return x.v.map(b => b === null ? null : b ? 'TRUE' : 'FALSE');
    return x.v.map(numStr);
  }
  function asNums(x) {
    if (!x || x.t === 'null') return [];
    if (x.t === 'list') return x.v.map(e => asNums(e)[0] ?? null);
    if (x.t !== 'vec') rerr('cannot coerce to numeric');
    if (x.type === 'character') return x.v.map(s => { if (s === null) return null; const n = Number(String(s).trim()); return s.trim() === '' || Number.isNaN(n) ? null : n; });
    if (x.type === 'logical') return x.v.map(b => b === null ? null : b ? 1 : 0);
    return x.v.slice();
  }
  function asBools(x) {
    if (!x || x.t === 'null') return [];
    if (x.t !== 'vec') rerr('argument is not interpretable as logical');
    if (x.type === 'logical') return x.v.slice();
    if (x.type === 'character') return x.v.map(s => s === 'TRUE' || s === 'true' || s === 'T' ? true : s === 'FALSE' || s === 'false' || s === 'F' ? false : null);
    return x.v.map(n => n === null || Number.isNaN(n) ? null : n !== 0);
  }
  function coerce(x, type) {
    if (x.t !== 'vec') rerr('cannot coerce');
    if (x.type === type && !x.levels) return x;
    if (type === 'character') return chr(asStrs(x));
    if (type === 'logical') return lgl(asBools(x));
    if (type === 'integer') return int(asNums(x).map(n => n === null || !Number.isFinite(n) ? null : Math.trunc(n)));
    return dbl(asNums(x));
  }
  function rtypeof(x) {
    if (!x || x.t === 'null') return 'NULL';
    if (x.t === 'vec') return x.type; if (x.t === 'list' || x.t === 'df' || x.t === 'gg') return 'list';
    if (x.t === 'closure') return 'closure'; if (x.t === 'builtin') return 'builtin'; if (x.t === 'formula') return 'language';
    return 'unknown';
  }
  function rclass(x) {
    if (!x || x.t === 'null') return ['NULL'];
    if (x.t === 'rother') return x.cls && x.cls.length ? x.cls : ['unknown'];
    if (x.t === 'vec') { if (x.levels) return ['factor']; if (x.cls) return x.cls; if (x.dim) return ['matrix', 'array']; return [x.type === 'double' ? 'numeric' : x.type]; }
    if (x.t === 'df') return x.tibble ? (x.groups && x.groups.length ? ['grouped_df', 'tbl_df', 'tbl', 'data.frame'] : ['tbl_df', 'tbl', 'data.frame']) : ['data.frame'];
    if (x.t === 'list') return ['list'];
    if (x.t === 'closure' || x.t === 'builtin') return ['function'];
    if (x.t === 'gg') return ['gg', 'ggplot'];
    if (x.t === 'formula') return ['formula'];
    return ['unknown'];
  }
  const scalarNum = (x, what) => { const a = asNums(x); if (!a.length || a[0] === null) rerr('invalid \'' + (what || 'argument') + '\''); return a[0]; };
  const scalarStr = x => { const a = asStrs(x); return a.length ? a[0] : null; };
  function truthy(x, what) {
    const b = asBools(x);
    if (!b.length) rerr('argument is of length zero');
    if (b[0] === null) rerr('missing value where TRUE/FALSE needed');
    return b[0];
  }
  /** combine values (c()) */
  function combine(items) {
    items = items.filter(it => it.value.t !== 'null');
    if (!items.length) return NULLV;
    if (items.some(it => it.value.t === 'list' || it.value.t === 'df')) {
      const v = [], names = []; let anyN = false;
      items.forEach(it => {
        const x = it.value;
        if (x.t === 'list') x.v.forEach((e, i) => { v.push(e); names.push(x.names ? x.names[i] : ''); if (x.names) anyN = true; });
        else if (x.t === 'vec') x.v.forEach((e, i) => { v.push(sub1(x, i)); names.push(it.name || ''); if (it.name) anyN = true; });
        else { v.push(x); names.push(it.name || ''); if (it.name) anyN = true; }
      });
      return { t: 'list', v, names: anyN ? names : null };
    }
    if (items.some(it => it.value.t !== 'vec')) rerr('cannot combine objects of this type in c()');
    if (items.every(it => it.value.levels)) { // factors combine to factor with union levels
      const lv = []; items.forEach(it => it.value.levels.forEach(l => { if (!lv.includes(l)) lv.push(l); }));
      const s = items.flatMap(it => asStrs(it.value));
      return mk('integer', s.map(z => z === null ? null : lv.indexOf(z) + 1), { levels: lv });
    }
    let type = 'logical';
    items.forEach(it => { const ty = it.value.levels ? 'character' : it.value.type; if (RANK[ty] > RANK[type]) type = ty; });
    const v = [], names = []; let anyN = false;
    items.forEach(it => {
      const x = it.value.levels ? chr(asStrs(it.value)) : it.value; const cv = coerce(x, type).v;
      cv.forEach((e, i) => {
        v.push(e);
        let nm = x.names ? x.names[i] : '';
        if (it.name) nm = x.v.length > 1 ? it.name + (nm || (i + 1)) : it.name;
        if (nm) anyN = true; names.push(nm || '');
      });
    });
    return mk(type, v, anyN ? { names } : null);
  }
  /** element i of vector as length-1 vector */
  function sub1(x, i) { const r = mk(x.type, [x.v[i]]); if (x.levels) r.levels = x.levels; return r; }
  function vecLike(x, v, keepNames) { const r = mk(x.type, v); if (x.levels) r.levels = x.levels; if (keepNames && x.names) r.names = x.names; return r; }

  /* =====================================================================
     2. Tokenizer
     ===================================================================== */
  const KW = new Set(['if', 'else', 'for', 'while', 'repeat', 'function', 'return_', 'in', 'break', 'next', 'TRUE', 'FALSE', 'NULL', 'NA', 'NA_integer_', 'NA_real_', 'NA_character_', 'Inf', 'NaN', 'T', 'F']);
  function tokenize(src) {
    const toks = []; let i = 0, line = 1; const stack = [];
    const push = (type, value, start) => toks.push({ type, value, line, start, end: i });
    while (i < src.length) {
      const c = src[i], s = i;
      if (c === '\n') { i++; if (!stack.length || stack[stack.length - 1] === '{') push('nl', '\n', s); line++; continue; }
      if (c === ' ' || c === '\t' || c === '\r' || c === ' ') { i++; continue; }
      if (c === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        let m = /^(0[xX][0-9a-fA-F]+|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)(L?)/.exec(src.slice(i));
        i += m[0].length;
        push('num', { v: Number(m[1]), int: m[4] === 'L' }, s); continue;
      }
      if (/[A-Za-z.À-￿]/.test(c) && c !== '×') {
        let m = /^[A-Za-z.À-￿][A-Za-z0-9._À-￿]*/.exec(src.slice(i));
        i += m[0].length; push('id', m[0], s); continue;
      }
      if (c === '`') { const e = src.indexOf('`', i + 1); if (e < 0) throw new RError('unexpected INCOMPLETE_STRING', 'parse'); i = e + 1; push('id', src.slice(s + 1, e), s); toks[toks.length - 1].quoted = true; continue; }
      if (c === '"' || c === "'") {
        let j = i + 1, out = '';
        while (j < src.length && src[j] !== c) {
          if (src[j] === '\\') { const n = src[j + 1]; out += n === 'n' ? '\n' : n === 't' ? '\t' : n === '\\' ? '\\' : n === '"' ? '"' : n === "'" ? "'" : n; j += 2; }
          else { if (src[j] === '\n') line++; out += src[j++]; }
        }
        if (j >= src.length) { const e = new RError('unexpected INCOMPLETE_STRING', 'parse'); e.incomplete = true; throw e; }
        i = j + 1; push('str', out, s); continue;
      }
      if (c === '%') { const e = src.indexOf('%', i + 1); if (e < 0 || src.slice(i, e).includes('\n')) throw new RError('unexpected input', 'parse'); i = e + 1; push('op', src.slice(s, i), s); continue; }
      const three = src.substr(i, 3), two = src.substr(i, 2);
      if (three === '<<-') { i += 3; push('op', '<<-', s); continue; }
      if (['<-', '->', '<=', '>=', '==', '!=', '&&', '||', '|>', '::', '**'].includes(two)) { i += 2; push('op', two === '**' ? '^' : two, s); continue; }
      if (two === '[[') { i += 2; stack.push('[['); push('op', '[[', s); continue; }
      if (c === '(' || c === '[' || c === '{') { i++; stack.push(c); push('op', c, s); continue; }
      if (c === ')' || c === '}') { i++; stack.pop(); push('op', c, s); continue; }
      if (c === ']') {
        const top = stack[stack.length - 1];
        if (top === '[[') { if (src[i + 1] !== ']') throw new RError("unexpected ']'", 'parse'); i += 2; stack.pop(); push('op', ']]', s); continue; }
        i++; stack.pop(); push('op', ']', s); continue;
      }
      if ('+-*/^<>!&|~?:=$@,;'.includes(c)) { i++; push('op', c, s); continue; }
      throw new RError('unexpected input "' + c + '"', 'parse');
    }
    toks.push({ type: 'eof', value: null, line, start: src.length, end: src.length, open: stack.length });
    return toks;
  }

  /* =====================================================================
     3. Parser (Pratt)
     ===================================================================== */
  const BIN = {
    '?': [1, 'L'], '=': [2, 'R'], '<-': [3, 'R'], '<<-': [3, 'R'], '->': [4, 'L'], '~': [5, 'L'],
    '||': [6, 'L'], '|': [6, 'L'], '&&': [7, 'L'], '&': [7, 'L'],
    '==': [9, 'L'], '!=': [9, 'L'], '<': [9, 'L'], '>': [9, 'L'], '<=': [9, 'L'], '>=': [9, 'L'],
    '+': [10, 'L'], '-': [10, 'L'], '*': [11, 'L'], '/': [11, 'L'], '|>': [12, 'L'], ':': [13, 'L'], '^': [15, 'R']
  };
  function parse(src) {
    const toks = tokenize(src); let p = 0;
    const peek = () => toks[p], next = () => toks[p++];
    const isOp = (v) => toks[p].type === 'op' && toks[p].value === v;
    const skipNl = () => { while (toks[p].type === 'nl' || (toks[p].type === 'op' && toks[p].value === ';' && false)) p++; };
    const fail = (t) => {
      if (t.type === 'eof') { const e = new RError('unexpected end of input', 'parse'); e.incomplete = true; throw e; }
      const shown = t.type === 'str' ? 'string constant' : t.type === 'num' ? 'numeric constant' : t.type === 'id' ? 'symbol' : t.type === 'nl' ? 'end of line' : "'" + t.value + "'";
      throw new RError('unexpected ' + shown + ' (line ' + t.line + ')', 'parse');
    };
    const expect = v => { if (!isOp(v)) fail(peek()); return next(); };
    function binInfo(t) {
      if (t.type !== 'op') return null;
      if (t.value.length > 1 && t.value[0] === '%' && t.value.endsWith('%')) return [12, 'L'];
      return BIN[t.value] || null;
    }
    function parseExpr(minBp) {
      let left = parsePrefix();
      for (;;) {
        const t = peek();
        // postfix: call, index, $, @
        if (t.type === 'op' && (t.value === '(' || t.value === '[' || t.value === '[[' || t.value === '$' || t.value === '@')) {
          if (16 < minBp) break;
          next();
          if (t.value === '(') { left = { k: 'call', fn: left, args: parseArgs(')'), start: left.start, end: toks[p - 1].end }; continue; }
          if (t.value === '[') { left = { k: 'index', obj: left, args: parseArgs(']'), dbl: false, start: left.start, end: toks[p - 1].end }; continue; }
          if (t.value === '[[') { left = { k: 'index', obj: left, args: parseArgs(']]'), dbl: true, start: left.start, end: toks[p - 1].end }; continue; }
          const nt = next(); if (nt.type !== 'id' && nt.type !== 'str') fail(nt);
          left = { k: 'dollar', obj: left, name: nt.value, start: left.start, end: nt.end }; continue;
        }
        if (t.type === 'op' && t.value === '::') { next(); const nt = next(); if (nt.type !== 'id') fail(nt); left = { k: 'id', name: nt.value, pkg: left.name, start: left.start, end: nt.end }; continue; }
        const bi = binInfo(t);
        if (!bi || bi[0] < minBp) break;
        if (bi[0] === minBp && bi[1] === 'L') break;
        next(); skipNl();
        const right = parseExpr(bi[1] === 'R' ? bi[0] : bi[0] + 1);
        const op = t.value, node = { start: left.start, end: right.end };
        if (op === '<-' || op === '=' || op === '<<-') Object.assign(node, { k: 'assign', op, target: left, value: right });
        else if (op === '->') Object.assign(node, { k: 'assign', op: '<-', target: right, value: left });
        else if (op === '~') Object.assign(node, { k: 'formula', lhs: left, rhs: right });
        else if (op === '?') Object.assign(node, { k: 'help', topic: right });
        else Object.assign(node, { k: 'bin', op, l: left, r: right });
        left = node;
      }
      return left;
    }
    function parseArgs(close) {
      const args = [];
      for (;;) {
        skipNl();
        if (isOp(close)) { next(); return args; }
        let name = null;
        const t = peek(), t2 = toks[p + 1];
        if ((t.type === 'id' || t.type === 'str') && t2 && t2.type === 'op' && t2.value === '=' && !(toks[p + 2] && toks[p + 2].type === 'op' && toks[p + 2].value === '=')) { name = t.value; p += 2; skipNl(); }
        if (isOp(',') || isOp(close)) args.push({ name, value: null });
        else args.push({ name, value: parseExpr(3) });
        skipNl();
        if (isOp(',')) { next(); skipNl(); if (isOp(close)) { args.push({ name: null, value: null }); next(); return args; } continue; }
        if (isOp(close)) { next(); return args; }
        fail(peek());
      }
    }
    function parseBody() { skipNl(); return parseExpr(2); }
    function parsePrefix() {
      skipNl();
      const t = next();
      if (t.type === 'num') return { k: 'num', v: t.value.v, int: t.value.int, start: t.start, end: t.end };
      if (t.type === 'str') return { k: 'str', v: t.value, start: t.start, end: t.end };
      if (t.type === 'id') {
        const w = t.quoted ? null : t.value;
        if (w === 'TRUE' || w === 'T') return { k: 'const', v: 'TRUE', start: t.start, end: t.end };
        if (w === 'FALSE' || w === 'F') return { k: 'const', v: 'FALSE', start: t.start, end: t.end };
        if (['NULL', 'NA', 'Inf', 'NaN', 'NA_integer_', 'NA_real_', 'NA_character_'].includes(w)) return { k: 'const', v: w, start: t.start, end: t.end };
        if (w === 'function') {
          expect('('); const params = [];
          for (;;) { skipNl(); if (isOp(')')) { next(); break; } const nt = next(); if (nt.type !== 'id') fail(nt); let def = null; skipNl(); if (isOp('=')) { next(); def = parseExpr(3); } params.push({ name: nt.value, def }); skipNl(); if (isOp(',')) next(); }
          const body = parseBody();
          return { k: 'function', params, body, start: t.start, end: body.end, src: src.slice(t.start, body.end) };
        }
        if (w === 'if') {
          expect('('); skipNl(); const c = parseExpr(1); skipNl(); expect(')');
          const a = parseBody(); let b = null;
          let q = p; while (toks[q].type === 'nl') q++;
          if (toks[q].type === 'id' && toks[q].value === 'else') { p = q + 1; b = parseBody(); }
          return { k: 'if', c, a, b, start: t.start, end: (b || a).end };
        }
        if (w === 'for') { expect('('); const v = next(); if (v.type !== 'id') fail(v); const inT = next(); if (inT.value !== 'in') fail(inT); const seq = parseExpr(1); expect(')'); const body = parseBody(); return { k: 'for', v: v.value, seq, body, start: t.start, end: body.end }; }
        if (w === 'while') { expect('('); const c = parseExpr(1); expect(')'); const body = parseBody(); return { k: 'while', c, body, start: t.start, end: body.end }; }
        if (w === 'repeat') { const body = parseBody(); return { k: 'while', c: { k: 'const', v: 'TRUE' }, body, start: t.start, end: body.end }; }
        if (w === 'break' || w === 'next') return { k: w, start: t.start, end: t.end };
        return { k: 'id', name: t.value, start: t.start, end: t.end };
      }
      if (t.type === 'op') {
        if (t.value === '(') { skipNl(); const e = parseExpr(1); skipNl(); expect(')'); return { k: 'paren', e, start: t.start, end: toks[p - 1].end }; }
        if (t.value === '{') {
          const body = [];
          for (;;) { while (peek().type === 'nl' || isOp(';')) next(); if (isOp('}')) { next(); break; } if (peek().type === 'eof') fail(peek()); body.push(parseExpr(1)); if (!(peek().type === 'nl' || isOp(';') || isOp('}'))) fail(peek()); }
          return { k: 'block', body, start: t.start, end: toks[p - 1].end };
        }
        if (t.value === '-' || t.value === '+') { const e = parseExpr(14); return { k: 'un', op: t.value, e, start: t.start, end: e.end }; }
        if (t.value === '!') { const e = parseExpr(8); return { k: 'un', op: '!', e, start: t.start, end: e.end }; }
        if (t.value === '~') { const e = parseExpr(6); return { k: 'formula', lhs: null, rhs: e, start: t.start, end: e.end }; }
        if (t.value === '?') { const e = parseExpr(2); return { k: 'help', topic: e, start: t.start, end: e.end }; }
      }
      fail(t);
    }
    // top level: list of statements with line info
    const stmts = [];
    for (;;) {
      while (peek().type === 'nl' || isOp(';')) next();
      if (peek().type === 'eof') break;
      const first = peek();
      const e = parseExpr(1);
      const last = toks[p - 1];
      e.line0 = first.line; e.line1 = last.line; e.text = src.slice(first.start, last.end);
      stmts.push(e);
      if (!(peek().type === 'nl' || isOp(';') || peek().type === 'eof')) fail(peek());
    }
    return stmts;
  }
  /* =====================================================================
     4. Evaluator
     ===================================================================== */
  const B = {}; // builtins: name -> {fn(args, ctx), nse, invisible}
  function def(names, fn, o) { (Array.isArray(names) ? names : [names]).forEach(n => { B[n] = Object.assign({ t: 'builtin', name: n, fn }, o || {}); }); }

  function constVal(v) {
    switch (v) {
      case 'TRUE': return lgl([true]); case 'FALSE': return lgl([false]); case 'NULL': return NULLV;
      case 'NA': return lgl([null]); case 'NA_integer_': return int([null]); case 'NA_real_': return dbl([null]);
      case 'NA_character_': return chr([null]); case 'Inf': return dbl([Infinity]); case 'NaN': return dbl([NaN]);
    }
  }
  function callName(ast) { return ast && ast.k === 'call' && ast.fn.k === 'id' ? ast.fn.name : null; }

  const VIS_KEEP = new Set(['assign', 'call', 'block', 'if', 'for', 'while', 'help', 'break', 'next']);
  function evalNode(ast, env, S) {
    S = S || CUR_S;
    if (ast.k === '.value') return ast.v;
    const v = evalNode0(ast, env, S);
    if (ast.k === 'assign') S._invis = true;
    else if (!VIS_KEEP.has(ast.k) && !(ast.k === 'bin' && (ast.op === '%>%' || ast.op === '|>'))) S._invis = false;
    return v;
  }
  function evalNode0(ast, env, S) {
    switch (ast.k) {
      case 'num': return ast.int ? int([ast.v]) : dbl([ast.v]);
      case 'str': return chr([ast.v]);
      case 'const': return constVal(ast.v);
      case 'id': {
        const v = env.get(ast.name);
        if (v === undefined) { if (B[ast.name]) return B[ast.name]; rerr("object '" + ast.name + "' not found"); }
        return v;
      }
      case 'paren': return evalNode(ast.e, env, S);
      case 'block': { let r = NULLV; for (const e of ast.body) r = evalNode(e, env, S); return r; }
      case 'assign': { const v = evalNode(ast.value, env, S); assign(ast.target, v, env, S, ast.op === '<<-'); return v; }
      case 'un': {
        const x = evalNode(ast.e, env, S);
        if (ast.op === '!') { if (!isVec(x)) rerr('invalid argument type'); return mk('logical', asBools(x).map(b => b === null ? null : !b), x.names ? { names: x.names } : null); }
        if (ast.op === '-') { if (!isVec(x) || x.type === 'character') rerr('invalid argument to unary operator'); const t = x.type === 'logical' ? 'integer' : x.type; return mk(t, asNums(x).map(n => n === null ? null : -n), x.names ? { names: x.names } : null); }
        return x;
      }
      case 'bin': return evalBin(ast, env, S);
      case 'formula': return { t: 'formula', lhs: ast.lhs, rhs: ast.rhs, env };
      case 'help': { const nm = ast.topic.k === 'id' ? ast.topic.name : ast.topic.k === 'str' ? ast.topic.v : ''; S.help(nm); return S.invisible(NULLV); }
      case 'if': { const c = evalNode(ast.c, env, S); if (truthy(c)) return evalNode(ast.a, env, S); return ast.b ? evalNode(ast.b, env, S) : S.invisible(NULLV); }
      case 'for': {
        const sq = evalNode(ast.seq, env, S); const n = len(sq); let guard = 0;
        for (let i = 0; i < n; i++) {
          if (++guard > 1e6) rerr('loop ran too long (practice console limit)');
          env.set(ast.v, sq.t === 'list' ? sq.v[i] : sq.t === 'df' ? sq.cols[i] : sub1(sq, i));
          try { evalNode(ast.body, env, S); } catch (e) { if (e instanceof Signal && e.kind === 'break') break; if (e instanceof Signal && e.kind === 'next') continue; throw e; }
        }
        return S.invisible(NULLV);
      }
      case 'while': {
        let guard = 0;
        while (truthy(evalNode(ast.c, env, S))) {
          if (++guard > 1e5) rerr('loop ran more than 100000 times — infinite loop? (practice console limit)');
          try { evalNode(ast.body, env, S); } catch (e) { if (e instanceof Signal && e.kind === 'break') break; if (e instanceof Signal && e.kind === 'next') continue; throw e; }
        }
        return S.invisible(NULLV);
      }
      case 'break': case 'next': throw new Signal(ast.k);
      case 'function': return { t: 'closure', params: ast.params, body: ast.body, env, src: ast.src };
      case 'dollar': {
        const o = evalNode(ast.obj, env, S);
        return dollar(o, ast.name);
      }
      case 'index': {
        const o = evalNode(ast.obj, env, S);
        const args = ast.args.map(a => a.value === null ? { name: a.name, missing: true } : { name: a.name, value: evalNode(a.value, env, S) });
        return ast.dbl ? index2(o, args) : index1(o, args);
      }
      case 'call': return evalCall(ast, env, S);
    }
    rerr('cannot evaluate expression');
  }

  function dollar(o, name) {
    if (isDF(o)) { const i = o.names.indexOf(name); if (i < 0) { if (o.tibble) S_warn('Unknown or uninitialised column: `' + name + '`.'); return NULLV; } return o.cols[i]; }
    if (isList(o)) { if (!o.names) return NULLV; let i = o.names.indexOf(name); if (i < 0) { const c = o.names.filter(n => n.startsWith(name)); if (c.length === 1) i = o.names.indexOf(c[0]); } return i < 0 ? NULLV : o.v[i]; }
    if (o && o.t === 'gg') return o[name] !== undefined ? toR(o[name]) : NULLV;
    if (isVec(o)) rerr('$ operator is invalid for atomic vectors');
    return NULLV;
  }
  let S_warn = () => {};
  function toR(js) {
    if (js === null || js === undefined) return NULLV;
    if (js.t) return js;
    if (Array.isArray(js)) return typeof js[0] === 'number' ? dbl(js) : chr(js.map(String));
    if (typeof js === 'number') return dbl([js]); if (typeof js === 'string') return chr([js]); if (typeof js === 'boolean') return lgl([js]);
    if (typeof js === 'object') { const names = Object.keys(js); return { t: 'list', v: names.map(k => toR(js[k])), names }; }
    return NULLV;
  }

  /* ---------- binary operators ---------- */
  function recycle(a, b, f) {
    const n = (a.length === 0 || b.length === 0) ? 0 : Math.max(a.length, b.length), out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = f(a[i % a.length], b[i % b.length]);
    return out;
  }
  function arith(op, x, y) {
    if (x.t === 'null' || y.t === 'null') return dbl([]);
    if (!isVec(x) || !isVec(y)) rerr('non-numeric argument to binary operator');
    if (x.type === 'character' || y.type === 'character' || x.levels || y.levels) rerr('non-numeric argument to binary operator');
    const a = asNums(x), b = asNums(y);
    const bothInt = (x.type === 'integer' || x.type === 'logical') && (y.type === 'integer' || y.type === 'logical');
    let f, type = bothInt ? 'integer' : 'double';
    switch (op) {
      case '+': f = (p, q) => p + q; break; case '-': f = (p, q) => p - q; break; case '*': f = (p, q) => p * q; break;
      case '/': f = (p, q) => p / q; type = 'double'; break; case '^': f = (p, q) => Math.pow(p, q); type = 'double'; break;
      case '%%': f = (p, q) => q === 0 ? NaN : p - Math.floor(p / q) * q; break;
      case '%/%': f = (p, q) => Math.floor(p / q); break;
    }
    const v = recycle(a, b, (p, q) => p === null || q === null ? null : f(p, q));
    const names = x.names && x.v.length >= y.v.length ? x.names : y.names && y.v.length >= x.v.length ? y.names : null;
    if (x.dim || y.dim) return mk(type, v, { dim: (x.dim || y.dim).slice() });
    return mk(type, v, names ? { names } : null);
  }
  function compare(op, x, y) {
    if (x.t === 'null' || y.t === 'null') return lgl([]);
    if (!isVec(x) || !isVec(y)) rerr('comparison is possible only for atomic types');
    const useStr = x.type === 'character' || y.type === 'character' || x.levels || y.levels;
    const a = useStr ? asStrs(x) : asNums(x), b = useStr ? asStrs(y) : asNums(y);
    const f = { '==': (p, q) => p === q, '!=': (p, q) => p !== q, '<': (p, q) => p < q, '>': (p, q) => p > q, '<=': (p, q) => p <= q, '>=': (p, q) => p >= q }[op];
    const names = x.names && x.v.length >= y.v.length ? x.names : null;
    return mk('logical', recycle(a, b, (p, q) => p === null || q === null || Number.isNaN(p) || Number.isNaN(q) ? null : f(p, q)), names ? { names } : null);
  }
  function logic(op, x, y) {
    const a = asBools(x), b = asBools(y);
    if (op === '&') return lgl(recycle(a, b, (p, q) => p === false || q === false ? false : p === null || q === null ? null : true));
    return lgl(recycle(a, b, (p, q) => p === true || q === true ? true : p === null || q === null ? null : false));
  }
  function pipeInto(lhsVal, rhs, env, S) {
    // rhs: call f(args) -> f(lhs, args); id f -> f(lhs)
    let call;
    if (rhs.k === 'call') call = Object.assign({}, rhs, { args: [{ name: null, value: { k: '.value', v: lhsVal } }].concat(rhs.args) });
    else if (rhs.k === 'id') call = { k: 'call', fn: rhs, args: [{ name: null, value: { k: '.value', v: lhsVal } }] };
    else if (rhs.k === 'paren' && rhs.e.k === 'function') { const f = evalNode(rhs.e, env, S); return callFn(f, [{ name: null, value: lhsVal }], env, S, 'function'); }
    else rerr('The pipe operator requires a function call as RHS');
    return evalCall(call, env, S);
  }
  function evalBin(ast, env, S) {
    const op = ast.op;
    if (op === '%>%' || op === '|>') { const l = evalNode(ast.l, env, S); return pipeInto(l, ast.r, env, S); }
    if (op === '&&' || op === '||') {
      const l = evalNode(ast.l, env, S); const lb = asBools(l);
      if (lb.length > 1) rerr("'length = " + lb.length + "' in coercion to 'logical(1)'");
      if (op === '&&') { if (lb[0] === false) return lgl([false]); const r = asBools(evalNode(ast.r, env, S))[0]; return lgl([lb[0] === null ? (r === false ? false : null) : r ?? null]); }
      if (lb[0] === true) return lgl([true]); const r = asBools(evalNode(ast.r, env, S))[0]; return lgl([lb[0] === null ? (r === true ? true : null) : r ?? null]);
    }
    const x = evalNode(ast.l, env, S), y = evalNode(ast.r, env, S);
    try { return evalBin2(op, x, y, env, S); } catch (e) { if (e instanceof RError && !e.rcall) e.rcall = deparse(ast); throw e; }
  }
  function evalBin2(op, x, y, env, S) {
    if (op === '+' && x && x.t === 'gg') return ggAdd(x, y);
    if (op === '+' && x && x.t === 'gglayer') rerr('Cannot add ggproto objects together. Did you forget to add this object to a ggplot object?');
    switch (op) {
      case '+': case '-': case '*': case '/': case '^': case '%%': case '%/%': return arith(op, x, y);
      case '==': case '!=': case '<': case '>': case '<=': case '>=': return compare(op, x, y);
      case '&': case '|': return logic(op, x, y);
      case ':': {
        const a = scalarNum(x, 'from'), b = scalarNum(y, 'to'); const v = [];
        const isInt = Number.isInteger(a); const step = a <= b ? 1 : -1;
        if (Math.abs(b - a) > 1e7) rerr('result would be too long a vector');
        for (let k = a; step > 0 ? k <= b + 1e-10 : k >= b - 1e-10; k += step) v.push(k);
        return isInt ? int(v) : dbl(v);
      }
      case '%in%': { const a = asStrs(x), b = new Set(asStrs(y)); return lgl(a.map(s => b.has(s))); }
    }
    const f = env.getFn(op); if (f) return callFn(f, [{ name: null, value: x }, { name: null, value: y }], env, S, op);
    rerr('could not find function "' + op + '"');
  }

  /* ---------- calls ---------- */
  function evalCall(ast, env, S) {
    let f, fname = null;
    if (ast.fn.k === 'id') {
      fname = ast.fn.name;
      f = env.getFn(fname) || B[fname];
      if (!f) { if (env.get(fname) !== undefined) rerr('attempt to apply non-function'); unsupported(fname); }
    } else { f = evalNode(ast.fn, env, S); fname = 'FUN'; if (!isFn(f)) rerr('attempt to apply non-function'); }
    if (f.t === 'builtin' && f.nse) { try { const r = f.fn(ast.args, { env, S, call: ast, name: fname }); S._invis = !!f.invisible; return r; } catch (e) { if (e instanceof RError && !e.rcall) e.rcall = fname + '()'; throw e; } }
    const args = [];
    for (const a of ast.args) {
      if (a.value === null) { args.push({ name: a.name, value: null, missing: true }); continue; }
      if (a.value.k === 'id' && a.value.name === '...') { const dots = env.get('...'); if (dots && dots.t === 'dots') dots.v.forEach(d => args.push(d)); continue; }
      args.push({ name: a.name, value: a.value.k === '.value' ? a.value.v : evalNode(a.value, env, S), ast: a.value });
    }
    return callFn(f, args, env, S, fname, ast);
  }
  function callFn(f, args, env, S, fname, ast) {
    if (f.t === 'builtin') {
      if (f.nse) { // called with already evaluated values (e.g. via pipe value) — wrap as value nodes
        const r0 = f.fn(args.map(a => ({ name: a.name, value: a.missing ? null : { k: '.value', v: a.value } })), { env, S, call: ast, name: fname });
        S._invis = !!f.invisible; return r0;
      }
      try { const r1 = f.fn(args, { env, S, call: ast, name: fname }); S._invis = !!f.invisible; return r1; }
      catch (e) { if (e instanceof RError && !e.rcall) e.rcall = fname + '()'; throw e; }
    }
    const fenv = new Env(f.env);
    const params = f.params, bound = new Array(params.length).fill(undefined); const rest = [];
    const used = new Array(args.length).fill(false);
    args.forEach((a, i) => { if (a.name) { const j = params.findIndex(p => p.name === a.name); if (j >= 0) { bound[j] = a; used[i] = true; } } });
    args.forEach((a, i) => { if (a.name && !used[i]) { const c = params.map((p, j) => j).filter(j => bound[j] === undefined && params[j].name !== '...' && params[j].name.startsWith(a.name)); if (c.length === 1) { bound[c[0]] = a; used[i] = true; } } });
    let pi = 0;
    args.forEach((a, i) => {
      if (used[i]) return;
      while (pi < params.length && (bound[pi] !== undefined || params[pi].name === '...')) { if (params[pi].name === '...') break; pi++; }
      if (pi < params.length && params[pi].name !== '...') { bound[pi] = a; used[i] = true; pi++; }
      else if (params.some(p => p.name === '...')) { rest.push(a); used[i] = true; }
      else rerr('unused argument (' + (a.name ? a.name + ' = ' : '') + (a.ast ? deparse(a.ast) : '…') + ')', fname + '()');
    });
    params.forEach((p, j) => { if (p.name === '...') fenv.set('...', { t: 'dots', v: rest }); else if (bound[j] && !bound[j].missing) fenv.set(p.name, bound[j].value); });
    params.forEach((p, j) => { if (p.name !== '...' && (!bound[j] || bound[j].missing) && p.def) fenv.set(p.name, { t: 'promise', ast: p.def }); });
    fenv.fname = fname;
    try { return forceAll(evalNode(f.body, fenv, S)); }
    catch (e) { if (e instanceof Signal && e.kind === 'return') return e.value; if (e instanceof RError && !e.rcall) e.rcall = fname + '(' + ')'; throw e; }
  }
  function forceAll(v) { return v; }
  // promises (default arguments) are forced on lookup
  const _get = Env.prototype.get;
  Env.prototype.get = function (n) {
    let e = this;
    while (e) { if (e.vars.has(n)) { let v = e.vars.get(n); if (v && v.t === 'promise') { v = evalNode(v.ast, e, CUR_S); e.vars.set(n, v); } return v; } e = e.parent; }
    return undefined;
  };
  void _get;
  let CUR_S = null;

  function deparse(ast) {
    if (!ast) return '';
    if (ast.text) return ast.text;
    switch (ast.k) {
      case 'num': return String(ast.v) + (ast.int ? 'L' : ''); case 'str': return JSON.stringify(ast.v); case 'const': return ast.v;
      case 'id': return ast.name; case 'bin': return deparse(ast.l) + ' ' + ast.op + ' ' + deparse(ast.r);
      case 'un': return ast.op + deparse(ast.e); case 'paren': return '(' + deparse(ast.e) + ')';
      case 'call': return deparse(ast.fn) + '(' + ast.args.map(a => (a.name ? a.name + ' = ' : '') + deparse(a.value)).join(', ') + ')';
      case 'dollar': return deparse(ast.obj) + '$' + ast.name;
      case 'index': return deparse(ast.obj) + (ast.dbl ? '[[' : '[') + ast.args.map(a => deparse(a.value)).join(', ') + (ast.dbl ? ']]' : ']');
      case 'formula': return (ast.lhs ? deparse(ast.lhs) + ' ' : '') + '~' + deparse(ast.rhs);
      case '.value': return '.';
    }
    return '…';
  }

  /* ---------- argument matching for builtins ---------- */
  function argm(args, spec) {
    // spec: ['x', 'n=6', ...]; returns object name -> value (R value) ; extra positional/named in .rest
    const names = spec.map(s => s.split('=')[0]); const out = { _rest: [] }; const used = new Array(args.length).fill(false);
    args.forEach((a, i) => { if (a.name && names.includes(a.name)) { out[a.name] = a.value; used[i] = true; } });
    let k = 0;
    args.forEach((a, i) => {
      if (used[i]) return;
      if (a.name) { out._rest.push(a); return; }
      while (k < names.length && (out[names[k]] !== undefined || names[k] === '...')) { if (names[k] === '...') break; k++; }
      if (k < names.length && names[k] !== '...') { out[names[k]] = a.value; k++; } else out._rest.push(a);
    });
    return out;
  }
  const optNum = (v, d) => v === undefined || v === null || v.t === 'null' ? d : scalarNum(v);
  const optBool = (v, d) => v === undefined || v === null ? d : truthy(v);
  const optStr = (v, d) => v === undefined || v === null ? d : scalarStr(v);

  /* ---------- indexing ---------- */
  function resolveIdx(idx, n, names, allowExtend) {
    // returns array of 0-based positions (null for NA / out-of-range)
    if (!idx || idx.missing) return Array.from({ length: n }, (_, i) => i);
    const x = idx.value;
    if (x.t === 'null') return [];
    if (!isVec(x)) rerr('invalid subscript type \'' + rtypeof(x) + '\'');
    if (x.type === 'logical') { const b = x.v, out = []; const m = Math.max(n, b.length); for (let i = 0; i < m; i++) { const v = b[i % b.length]; if (v === true) out.push(i); else if (v === null) out.push(null); } return out; }
    if (x.type === 'character' || x.levels) { const s = asStrs(x); return s.map(nm => { const i = names ? names.indexOf(nm) : -1; return i >= 0 ? i : (allowExtend ? { newName: nm } : null); }); }
    const nums = asNums(x).filter(v => v !== 0);
    if (nums.some(v => v !== null && v < 0)) {
      if (nums.some(v => v === null || v > 0)) rerr("can't mix positive and negative subscripts");
      const ex = new Set(nums.map(v => -Math.trunc(v) - 1)); return Array.from({ length: n }, (_, i) => i).filter(i => !ex.has(i));
    }
    return nums.map(v => v === null ? null : Math.trunc(v) - 1);
  }
  function naOf(type) { return null; }
  function index1(o, args) {
    if (o.t === 'null') return NULLV;
    if (isDF(o)) return dfIndex(o, args);
    if (isVec(o) && o.dim && args.length === 2) return matIndex(o, args);
    if (args.length > 1 && !isDF(o)) rerr('incorrect number of dimensions');
    if (isList(o)) { const pos = resolveIdx(args[0], o.v.length, o.names); return { t: 'list', v: pos.map(p => p === null || p >= o.v.length ? NULLV : o.v[p]), names: o.names ? pos.map(p => p === null ? '<NA>' : o.names[p] ?? '<NA>') : null }; }
    if (!isVec(o)) rerr("object of type '" + rtypeof(o) + "' is not subsettable");
    const pos = resolveIdx(args[0], o.v.length, o.names);
    const r = vecLike(o, pos.map(p => p === null || p >= o.v.length ? null : o.v[p]));
    if (o.names) r.names = pos.map(p => p === null || p >= o.v.length ? '<NA>' : o.names[p]);
    return r;
  }
  function index2(o, args) {
    if (args.length !== 1 || args[0].missing) { if (isDF(o) && args.length === 2) { const r = dfIndex(o, args); return r; } rerr('invalid subscript'); }
    const x = args[0].value;
    if (isDF(o)) { const nm = scalarStr(x); const i = x.type === 'character' ? o.names.indexOf(nm) : scalarNum(x) - 1; if (i < 0 || i >= o.names.length) rerr('subscript out of bounds'); return o.cols[i]; }
    if (isList(o)) { const i = x.type === 'character' ? (o.names || []).indexOf(scalarStr(x)) : scalarNum(x) - 1; if (i < 0 || i >= o.v.length) { if (x.type === 'character') return NULLV; rerr('subscript out of bounds'); } return o.v[i]; }
    if (isVec(o)) { const i = x.type === 'character' ? (o.names || []).indexOf(scalarStr(x)) : scalarNum(x) - 1; if (i < 0 || i >= o.v.length) rerr('subscript out of bounds'); return vecLike(o, [o.v[i]]); }
    rerr('object is not subsettable');
  }
  function matIndex(m, args) {
    const [nr, nc] = m.dim;
    const ri = resolveIdx(args[0], nr, null), ci = resolveIdx(args[1], nc, null);
    const v = []; ci.forEach(c => ri.forEach(r => v.push(m.v[c * nr + r])));
    if (ri.length === 1 || ci.length === 1) return mk(m.type, v);
    return mk(m.type, v, { dim: [ri.length, ci.length] });
  }

  /* ---------- assignment ---------- */
  function assign(target, value, env, S, sup) {
    if (target.k === 'id' || target.k === 'str') { const n = target.k === 'id' ? target.name : target.v; if (sup) env.setSuper(n, value); else env.set(n, value); return; }
    if (target.k === 'dollar') {
      const obj = getForAssign(target.obj, env, S);
      assign(target.obj, setDollar(obj, target.name, value), env, S, sup); return;
    }
    if (target.k === 'index') {
      const obj = getForAssign(target.obj, env, S);
      const args = target.args.map(a => a.value === null ? { missing: true } : { value: evalNode(a.value, env, S) });
      assign(target.obj, target.dbl ? setIndex2(obj, args, value) : setIndex1(obj, args, value), env, S, sup); return;
    }
    if (target.k === 'call' && target.fn.k === 'id' && ['names', 'colnames', 'levels'].includes(target.fn.name)) {
      const obj = getForAssign(target.args[0].value, env, S); const nm = target.fn.name;
      let r;
      if (isDF(obj)) { r = Object.assign({}, obj, { names: asStrs(value) }); }
      else if (nm === 'levels' && isFactor(obj)) r = Object.assign({}, obj, { levels: asStrs(value) });
      else if (isList(obj)) r = Object.assign({}, obj, { names: asStrs(value) });
      else if (isVec(obj)) r = Object.assign({}, obj, { names: value.t === 'null' ? undefined : asStrs(value) });
      else rerr('invalid names() assignment');
      assign(target.args[0].value, r, env, S, sup); return;
    }
    rerr('invalid assignment target');
  }
  function getForAssign(ast, env, S) { try { return evalNode(ast, env, S); } catch (e) { if (ast.k === 'id') return NULLV; throw e; } }
  function setDollar(obj, name, value) {
    if (isDF(obj)) {
      const names = obj.names.slice(), cols = obj.cols.slice(); const i = names.indexOf(name);
      if (value.t === 'null') { if (i >= 0) { names.splice(i, 1); cols.splice(i, 1); } return Object.assign({}, obj, { names, cols }); }
      let col = value;
      if (!isVec(col)) rerr('replacement must be a vector');
      if (col.v.length === 1 && obj.nrow !== 1) col = vecLike(col, Array(obj.nrow).fill(col.v[0]));
      if (col.v.length !== obj.nrow) rerr('replacement has ' + col.v.length + ' rows, data has ' + obj.nrow);
      if (i >= 0) cols[i] = col; else { names.push(name); cols.push(col); }
      return Object.assign({}, obj, { names, cols });
    }
    if (obj.t === 'null' || isList(obj)) {
      const l = obj.t === 'null' ? { t: 'list', v: [], names: [] } : { t: 'list', v: obj.v.slice(), names: (obj.names || obj.v.map(() => '')).slice() };
      const i = l.names.indexOf(name);
      if (value.t === 'null') { if (i >= 0) { l.v.splice(i, 1); l.names.splice(i, 1); } return l; }
      if (i >= 0) l.v[i] = value; else { l.v.push(value); l.names.push(name); }
      return l;
    }
    rerr('$ operator is invalid for atomic vectors');
  }
  function setIndex1(obj, args, value) {
    if (isDF(obj)) {
      if (args.length === 2) {
        const ri = resolveIdx(args[0], obj.nrow, null); const ci = resolveIdx(args[1], obj.names.length, obj.names, true);
        let df = obj;
        ci.forEach(c => {
          let name = c && c.newName ? c.newName : obj.names[c];
          const old = c && c.newName ? mk(value.type, Array(obj.nrow).fill(null)) : df.cols[df.names.indexOf(name)];
          const nv = setIndex1(old, [{ value: dbl(ri.map(r => r + 1)) }], value);
          df = setDollar(df, name, nv);
        });
        return df;
      }
      if (args.length === 1) { const nm = scalarStr(args[0].value); return setDollar(obj, nm, value); }
    }
    if (isList(obj)) {
      const pos = resolveIdx(args[0], obj.v.length, obj.names, true); const l = { t: 'list', v: obj.v.slice(), names: obj.names ? obj.names.slice() : null };
      pos.forEach((p, k) => { const val = isList(value) ? value.v[k % value.v.length] : isVec(value) ? sub1(value, k % value.v.length) : value; if (p && p.newName) { l.v.push(val); l.names = l.names || l.v.map(() => ''); l.names[l.v.length - 1] = p.newName; } else l.v[p] = val; });
      return l;
    }
    if (obj.t === 'null') obj = mk(value.type || 'logical', []);
    if (!isVec(obj) || !isVec(value)) rerr('incompatible types in subassignment');
    if (args.length === 2 && obj.dim) {
      const [nr, nc] = obj.dim; const ri = resolveIdx(args[0], nr), ci = resolveIdx(args[1], nc);
      const type = RANK[value.type] > RANK[obj.type] ? value.type : obj.type; const v = coerce(obj, type).v.slice(), vals = coerce(value, type).v; let k = 0;
      ci.forEach(c => ri.forEach(r => { v[c * nr + r] = vals[k++ % vals.length]; }));
      return mk(type, v, { dim: obj.dim });
    }
    const pos = resolveIdx(args[0], obj.v.length, obj.names, true);
    if (obj.levels) {
      const lab = asStrs(value); const v = obj.v.slice();
      pos.forEach((p, k) => { const s = lab[k % lab.length]; const code = s === null ? null : obj.levels.indexOf(s) + 1; if (code === 0) { S_warn('invalid factor level, NA generated'); v[p] = null; } else v[p] = code; });
      return Object.assign({}, obj, { v });
    }
    const type = RANK[value.type] > RANK[obj.type] ? value.type : obj.type;
    const v = coerce(obj, type).v.slice(), vals = coerce(value, type).v; const names = obj.names ? obj.names.slice() : null;
    if (!vals.length) rerr('replacement has length zero');
    pos.forEach((p, k) => {
      if (p === null) return;
      if (p.newName) { v.push(vals[k % vals.length]); const nn = names || v.map(() => ''); nn[v.length - 1] = p.newName; obj.names = nn; return; }
      while (v.length < p) v.push(null);
      v[p] = vals[k % vals.length];
    });
    const r = mk(type, v); if (names || obj.names) r.names = (obj.names || names).concat(Array(Math.max(0, v.length - (obj.names || names).length)).fill('')); return r;
  }
  function setIndex2(obj, args, value) {
    if (isList(obj) || obj.t === 'null') {
      const x = args[0].value;
      if (x.type === 'character') return setDollar(obj, scalarStr(x), value);
      const l = obj.t === 'null' ? { t: 'list', v: [], names: null } : { t: 'list', v: obj.v.slice(), names: obj.names ? obj.names.slice() : null };
      const i = scalarNum(x) - 1; while (l.v.length < i) l.v.push(NULLV); l.v[i] = value; if (l.names) while (l.names.length < l.v.length) l.names.push(''); return l;
    }
    if (isDF(obj)) { const x = args[0].value; return setDollar(obj, x.type === 'character' ? scalarStr(x) : obj.names[scalarNum(x) - 1], value); }
    return setIndex1(obj, args, value);
  }
  /* =====================================================================
     5. Data frames
     ===================================================================== */
  function mkDF(names, cols, o) {
    const nrow = cols.length ? cols[0].v.length : (o && o.nrow) || 0;
    return Object.assign({ t: 'df', names: names.slice(), cols: cols.slice(), nrow, tibble: false, groups: null, rownames: null }, o || {}, { nrow });
  }
  function dfCol(df, name) { const i = df.names.indexOf(name); return i < 0 ? null : df.cols[i]; }
  function takeVec(x, idx) { const r = vecLike(x, idx.map(i => i === null ? null : x.v[i])); return r; }
  function dfRows(df, idx) {
    const r = mkDF(df.names, df.cols.map(c => takeVec(c, idx)), { tibble: df.tibble, groups: df.groups });
    if (df.rownames && !df.tibble) r.rownames = idx.map(i => df.rownames[i]);
    r.nrow = idx.length; return r;
  }
  function dfIndex(df, args) {
    if (args.length === 1) { // df["col"] / df[c(1,2)] -> column subset
      const ci = resolveIdx(args[0], df.names.length, df.names);
      if (ci.some(c => c === null || c >= df.names.length)) rerr('undefined columns selected');
      const r = mkDF(ci.map(c => df.names[c]), ci.map(c => df.cols[c]), { tibble: df.tibble, rownames: df.rownames, nrow: df.nrow }); r.nrow = df.nrow; return r;
    }
    let ri = resolveIdx(args[0], df.nrow, df.rownames);
    if (ri.some(r => r !== null && r >= df.nrow)) ri = ri.map(r => r !== null && r >= df.nrow ? null : r);
    const ci = resolveIdx(args[1], df.names.length, df.names);
    if (ci.some(c => c === null || c >= df.names.length)) rerr(df.tibble ? "Can't subset columns that don't exist." : 'undefined columns selected');
    const drop = args[2] && args[2].name === 'drop' ? truthy(args[2].value) : !df.tibble;
    if (ci.length === 1 && drop) return takeVec(df.cols[ci[0]], ri);
    const sub = mkDF(ci.map(c => df.names[c]), ci.map(c => df.cols[c]), { tibble: df.tibble, rownames: df.rownames, nrow: df.nrow }); sub.nrow = df.nrow;
    return dfRows(sub, ri);
  }
  function makeDataFrame(args, tibble, S) {
    const names = [], cols = [];
    args.forEach((a, i) => {
      if (a.name === 'stringsAsFactors' || a.name === 'check.names') return;
      let v = a.value;
      if (isDF(v)) { v.names.forEach((n, j) => { names.push(n); cols.push(v.cols[j]); }); return; }
      if (!isVec(v)) rerr('cannot coerce class \'' + rclass(v)[0] + '\' to a data.frame');
      names.push(a.name || (a.ast ? deparse(a.ast) : 'V' + (i + 1))); cols.push(v.names ? Object.assign({}, v, { names: undefined }) : v);
    });
    const n = Math.max(0, ...cols.map(c => c.v.length));
    const out = cols.map((c, j) => {
      if (c.v.length === n) return c;
      if (tibble ? c.v.length === 1 : n % c.v.length === 0) return vecLike(c, Array.from({ length: n }, (_, i) => c.v[i % c.v.length]));
      rerr(tibble ? 'Tibble columns must have compatible sizes. Size ' + n + ': Existing data. Size ' + c.v.length + ': Column `' + names[j] + '`. Only values of size one are recycled.' : 'arguments imply differing number of rows: ' + cols.map(x => x.v.length).join(', '));
    });
    const df = mkDF(names, out, { tibble }); df.nrow = n; return df;
  }
  /** group index: [{keys:[R values as JS], idx:[...]}] sorted */
  function cmpVals(a, b) { if (a === b) return 0; if (a === null) return 1; if (b === null) return -1; if (typeof a === 'number' && typeof b === 'number') return a - b; const x = String(a), y = String(b); return x < y ? -1 : x > y ? 1 : 0; }
  function groupIndex(df) {
    const gs = df.groups || [];
    if (!gs.length) return [{ keys: [], idx: Array.from({ length: df.nrow }, (_, i) => i) }];
    const cols = gs.map(g => dfCol(df, g));
    const map = new Map();
    for (let i = 0; i < df.nrow; i++) {
      const keys = cols.map(c => c.v[i]); const k = JSON.stringify(keys);
      if (!map.has(k)) map.set(k, { keys, idx: [] }); map.get(k).idx.push(i);
    }
    return Array.from(map.values()).sort((a, b) => { for (let j = 0; j < gs.length; j++) { const c = cmpVals(cols[j].levels ? a.keys[j] : a.keys[j], cols[j].levels ? b.keys[j] : b.keys[j]); if (c) return c; } return 0; });
  }

  /* =====================================================================
     6. Formatting & printing (R style)
     ===================================================================== */
  function fmtExp(x, d) { const s = x.toExponential(d); return s.replace(/e([+-])(\d)$/, 'e$10$2'); }
  /** format a numeric array like print.default (7 significant digits, common decimals) */
  function fmtNums(arr, type, digits) {
    digits = digits || 7;
    if (type === 'integer') return arr.map(x => x === null ? 'NA' : String(x));
    const fin = arr.filter(x => x !== null && Number.isFinite(x));
    let dec = 0, mant = 0, fixW = 0, sciW = 0;
    fin.forEach(x => {
      const r = +x.toPrecision(digits); const s = String(Math.abs(r)).includes('e') ? Math.abs(r).toFixed(20).replace(/0+$/, '') : String(Math.abs(r));
      const d = s.includes('.') ? s.split('.')[1].length : 0; dec = Math.max(dec, Math.min(d, 15));
      const m = x.toExponential(digits - 1).split('e')[0].replace(/\.?0+$/, ''); mant = Math.max(mant, m.includes('.') ? m.split('.')[1].length : 0);
    });
    fin.forEach(x => { fixW = Math.max(fixW, Math.abs(x).toFixed(dec).length + (x < 0 ? 1 : 0)); sciW = Math.max(sciW, fmtExp(Math.abs(x), mant).length + (x < 0 ? 1 : 0)); });
    const sci = fin.length && fixW > sciW + 0;
    return arr.map(x => x === null ? 'NA' : Number.isNaN(x) ? 'NaN' : x === Infinity ? 'Inf' : x === -Infinity ? '-Inf' : sci ? fmtExp(x, mant) : x.toFixed(dec));
  }
  function quoteStr(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t') + '"'; }
  function fmtElems(x, quote) {
    if (x.levels) return asStrs(x).map(s => s === null ? '<NA>' : s);
    if (x.type === 'character') return x.v.map(s => s === null ? (quote ? 'NA' : '<NA>') : quote ? quoteStr(s) : s);
    if (x.type === 'logical') return x.v.map(b => b === null ? 'NA' : b ? 'TRUE' : 'FALSE');
    return fmtNums(x.v, x.type);
  }
  const padL = (s, w) => ' '.repeat(Math.max(0, w - s.length)) + s;
  const padR = (s, w) => s + ' '.repeat(Math.max(0, w - s.length));
  function printVector(x, W, quote) {
    if (quote === undefined) quote = true;
    const n = x.v.length;
    if (x.dim && x.dim.length === 2) return printMatrix(x, W);
    if (!n) return x.levels ? 'factor(0)\nLevels: ' + x.levels.join(' ') : (x.type === 'double' ? 'numeric' : x.type) + '(0)';
    const el = fmtElems(x, quote); const left = x.type === 'character' || !!x.levels;
    let out = [];
    if (x.names) {
      const nm = x.names.map(s => s === null ? '<NA>' : s);
      const w = Math.max(...el.map(s => s.length), ...nm.map(s => s.length));
      const per = Math.max(1, Math.floor(W / (w + 1)));
      for (let i = 0; i < n; i += per) {
        const sl = el.slice(i, i + per), sn = nm.slice(i, i + per);
        out.push(sn.map(s => padL(s, w)).join(' ')); out.push(sl.map(s => padL(s, w)).join(' '));
      }
    } else {
      const w = Math.max(...el.map(s => s.length)); const pw = ('[' + n + ']').length;
      const per = Math.max(1, Math.floor((W - pw) / (w + 1)));
      for (let i = 0; i < n; i += per) out.push(padL('[' + (i + 1) + ']', pw) + ' ' + el.slice(i, i + per).map(s => left ? padR(s, w) : padL(s, w)).join(' ').replace(/\s+$/, ''));
    }
    if (x.levels) out.push('Levels: ' + x.levels.join(' '));
    return out.join('\n');
  }
  function printMatrix(m, W) {
    const [nr, nc] = m.dim; const el = fmtElems(m, true);
    const cols = []; for (let c = 0; c < nc; c++) { const vals = el.slice(c * nr, c * nr + nr); const hd = '[,' + (c + 1) + ']'; const w = Math.max(hd.length, ...vals.map(s => s.length)); cols.push({ hd: padL(hd, w), vals: vals.map(s => padL(s, w)) }); }
    const rl = Array.from({ length: nr }, (_, r) => '[' + (r + 1) + ',]'); const rw = Math.max(...rl.map(s => s.length));
    const lines = [' '.repeat(rw) + ' ' + cols.map(c => c.hd).join(' ')];
    for (let r = 0; r < nr; r++) lines.push(padR(rl[r], rw) + ' ' + cols.map(c => c.vals[r]).join(' '));
    return lines.join('\n');
  }
  function printBaseDF(df, W) {
    if (!df.names.length) return 'data frame with 0 columns and ' + df.nrow + ' rows';
    if (!df.nrow) return '[1] ' + df.names.map(n => padR(n, 0)).join(' ') + '\n<0 rows> (or 0-length row.names)';
    const rn = df.rownames || Array.from({ length: df.nrow }, (_, i) => String(i + 1));
    const rw = Math.max(...rn.map(s => s.length));
    const cols = df.cols.map((c, j) => { const vals = fmtElems(c, false); const w = Math.max(df.names[j].length, ...vals.map(s => s.length)); return { hd: padL(df.names[j], w), vals: vals.map(s => padL(s, w)), w }; });
    const blocks = []; let cur = [], used = rw;
    cols.forEach(c => { if (cur.length && used + c.w + 1 > W) { blocks.push(cur); cur = []; used = rw; } cur.push(c); used += c.w + 1; });
    blocks.push(cur);
    return blocks.map(bl => [' '.repeat(rw) + ' ' + bl.map(c => c.hd).join(' ')].concat(rn.map((r, i) => padR(r, rw) + ' ' + bl.map(c => c.vals[i]).join(' '))).join('\n')).join('\n');
  }
  function typeAbbr(c) { if (c.levels) return '<fct>'; return { character: '<chr>', double: '<dbl>', integer: '<int>', logical: '<lgl>' }[c.type] || '<???>'; }
  /** pillar-style number: 3 significant digits */
  function pillarNums(arr) {
    const parts = arr.map(x => {
      if (x === null) return { s: 'NA', int: true };
      if (!Number.isFinite(x)) return { s: Number.isNaN(x) ? 'NaN' : x > 0 ? 'Inf' : '-Inf', int: true };
      if (Number.isInteger(x)) return { s: String(x), int: true };
      const ax = Math.abs(x); let d;
      if (ax >= 1) { const nInt = String(Math.floor(ax)).length; d = Math.max(0, 3 - nInt); }
      else d = Math.min(10, -Math.floor(Math.log10(ax)) + 2);
      let s = x.toFixed(d);
      if (d > 0 && Math.abs(+s - x) < 1e-9) s = s.replace(/0+$/, '').replace(/\.$/, '');
      if (!s.includes('.') && d > 0) return { s, int: true };
      if (d === 0) { if (+s === Math.round(x) && Number.isInteger(+s) && Math.abs(+s - x) < 1e-12) return { s, int: true }; s = s + '.'; }
      else if (Number.isInteger(+s) && Math.abs(+s - x) < 1e-12) return { s: String(+s), int: true };
      return { s, int: false };
    });
    const frac = Math.max(0, ...parts.map(p => p.int ? 0 : p.s.length - p.s.indexOf('.')));
    return parts.map(p => p.int ? p.s + ' '.repeat(frac) : p.s + ' '.repeat(frac - (p.s.length - p.s.indexOf('.'))));
  }
  function tibbleCells(c, maxW) {
    if (c.levels) return asStrs(c).map(s => s === null ? 'NA' : s);
    if (c.type === 'character') return c.v.map(s => s === null ? 'NA' : (s.length > maxW ? s.slice(0, maxW - 1) + '…' : s));
    if (c.type === 'logical') return c.v.map(b => b === null ? 'NA' : b ? 'TRUE' : 'FALSE');
    if (c.type === 'integer') return c.v.map(x => x === null ? 'NA' : String(x));
    return pillarNums(c.v);
  }
  function printTibble(df, W, nmax) {
    const n = df.nrow, show = nmax != null ? Math.min(n, nmax) : (n > 20 ? 10 : n);
    const lines = ['# A tibble: ' + n + ' × ' + df.names.length];
    if (df.groups && df.groups.length) lines.push('# Groups:   ' + df.groups.join(', ') + ' [' + groupIndex(df).length + ']');
    const idx = Array.from({ length: show }, (_, i) => i);
    const rnw = String(show).length;
    const cols = df.cols.map((c, j) => {
      const sub = takeVec(c, idx); const cells = tibbleCells(sub, 20); const ty = typeAbbr(c); const nm = df.names[j];
      const w = Math.max(nm.length, ty.length, ...cells.map(s => s.length));
      const left = c.type === 'character' || !!c.levels;
      return { hd: left ? padR(nm, w) : padL(nm, w), ty: left ? padR(ty, w) : padL(ty, w), cells: cells.map(s => left ? padR(s, w) : padL(s, w)), w, name: nm, type: ty };
    });
    let used = rnw + 1; const fit = [], extra = [];
    cols.forEach(c => { if (!extra.length && (used + c.w + 1 <= W || !fit.length)) { fit.push(c); used += c.w + 1; } else extra.push(c); });
    lines.push(' '.repeat(rnw) + ' ' + fit.map(c => c.hd).join(' '));
    lines.push(' '.repeat(rnw) + ' ' + fit.map(c => c.ty).join(' '));
    idx.forEach(i => lines.push(padL(String(i + 1), rnw) + ' ' + fit.map(c => c.cells[i]).join(' ')));
    if (show < n) lines.push('# ℹ ' + (n - show) + ' more row' + (n - show === 1 ? '' : 's'));
    if (extra.length) lines.push('# ℹ ' + extra.length + ' more variable' + (extra.length === 1 ? '' : 's') + ': ' + extra.map(c => c.name + ' ' + c.type).join(', '));
    return lines.map(l => l.replace(/\s+$/, '')).join('\n');
  }
  function printList(l, W, prefix) {
    prefix = prefix || '';
    if (!l.v.length) return 'list()';
    return l.v.map((e, i) => {
      const tag = prefix + (l.names && l.names[i] ? '$' + (/^[A-Za-z.][A-Za-z0-9._]*$/.test(l.names[i]) ? l.names[i] : '`' + l.names[i] + '`') : '[[' + (i + 1) + ']]');
      return tag + '\n' + (isList(e) ? printList(e, W, tag) : formatValue(e, W)) + '\n';
    }).join('\n');
  }
  function formatValue(x, W) {
    W = W || 80;
    if (!x || x.t === 'null') return 'NULL';
    if (x.t === 'vec') { if (x.cls && x.cls[0] === 'table') return printTable(x, W); return printVector(x, W); }
    if (x.t === 'df') return x.tibble ? printTibble(x, W) : printBaseDF(x, W);
    if (x.t === 'list') return printList(x, W);
    if (x.t === 'closure') return x.src || 'function(...)';
    if (x.t === 'builtin') return 'function (...) .Primitive("' + x.name + '")   # built into this practice console';
    if (x.t === 'formula') return (x.lhs ? deparse(x.lhs) + ' ' : '') + '~' + deparse(x.rhs);
    if (x.t === 'gg') return '<ggplot object: see the Plots pane>';
    if (x.t === 'gglayer') return '<ggplot2 layer/component — add it to a ggplot() with +>';
    return '<object>';
  }
  function printTable(x, W) {
    const el = x.v.map(String), nm = x.names || [];
    const w = Math.max(...el.map(s => s.length), ...nm.map(s => s.length));
    const per = Math.max(1, Math.floor(W / (w + 1))); const out = [x.dimname || ''];
    for (let i = 0; i < el.length; i += per) { out.push(nm.slice(i, i + per).map(s => padL(s, w)).join(' ')); out.push(el.slice(i, i + per).map(s => padL(s, w)).join(' ')); }
    return out.join('\n');
  }
  function strLine(c, n) {
    const ty = c.levels ? 'Factor w/ ' + c.levels.length + ' level' + (c.levels.length === 1 ? '' : 's') + ' ' + c.levels.slice(0, 5).map(quoteStr).join(',') + (c.levels.length > 5 ? ',..' : '') + ':' : { character: 'chr', double: 'num', integer: 'int', logical: 'logi' }[c.type];
    const head = c.levels ? c.v.slice(0, 10).map(String) : fmtElems(takeVec(c, Array.from({ length: Math.min(10, c.v.length) }, (_, i) => i)), true).map(s => s.trim());
    const dims = n > 1 && !c.levels ? ' [1:' + n + ']' : '';
    return ty + dims + ' ' + head.join(' ') + (c.v.length > 10 ? ' ...' : '');
  }
  function strOf(x) {
    if (isDF(x)) {
      const nw = Math.max(...x.names.map(n => n.length));
      const head = x.tibble ? (x.groups && x.groups.length ? 'gropd_df' : 'tibble') + ' [' + x.nrow + ' × ' + x.names.length + '] (S3: ' + rclass(x).join('/') + ')' : "'data.frame':\t" + x.nrow + ' obs. of  ' + x.names.length + ' variable' + (x.names.length === 1 ? '' : 's') + ':';
      return [head].concat(x.names.map((n, j) => ' $ ' + padR(n, nw) + ': ' + strLine(x.cols[j], x.tibble ? x.nrow : 0).replace(/ \[1:\d+\]/, x.tibble ? ' [1:' + x.nrow + ']' : ''))).join('\n');
    }
    if (isList(x)) return 'List of ' + x.v.length + '\n' + x.v.map((e, i) => ' $ ' + ((x.names && x.names[i]) || '') + ': ' + (isVec(e) ? strLine(e, e.v.length) : rclass(e)[0])).join('\n');
    if (isVec(x)) return ' ' + strLine(x, x.v.length);
    if (isFn(x)) return 'function (' + (x.params ? x.params.map(p => p.name).join(', ') : '...') + ')';
    return ' ' + rclass(x)[0];
  }
  function glimpseOf(df, W) {
    const nw = Math.max(...df.names.map(n => n.length));
    const lines = ['Rows: ' + df.nrow, 'Columns: ' + df.names.length];
    if (df.groups && df.groups.length) lines.push('Groups: ' + df.groups.join(', ') + ' [' + groupIndex(df).length + ']');
    df.cols.forEach((c, j) => {
      const take = takeVec(c, Array.from({ length: Math.min(40, df.nrow) }, (_, i) => i));
      const vals = c.levels ? asStrs(take) : c.type === 'character' ? take.v.map(s => s === null ? 'NA' : quoteStr(s)) : c.type === 'double' ? take.v.map(v => v === null ? 'NA' : numStr(+v.toPrecision(3))) : fmtElems(take, true).map(s => s.trim());
      let line = '$ ' + padR(df.names[j], nw) + ' ' + typeAbbr(c) + ' ' + vals.join(', ');
      if (line.length > W) line = line.slice(0, W - 1) + '…';
      lines.push(line);
    });
    return lines.join('\n');
  }
  function quantile(sorted, p) { const n = sorted.length; if (!n) return null; const h = (n - 1) * p, lo = Math.floor(h), hi = Math.ceil(h); return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]); }
  function signif(x, d) { return x === null ? null : x === 0 ? 0 : +x.toPrecision(d); }
  function summaryNums(a) {
    const v = a.filter(x => x !== null).sort((p, q) => p - q); const m = v.reduce((s, x) => s + x, 0) / v.length;
    const out = [v[0], quantile(v, 0.25), quantile(v, 0.5), m, quantile(v, 0.75), v[v.length - 1]];
    const names = ['Min.', '1st Qu.', 'Median', 'Mean', '3rd Qu.', 'Max.'];
    const nas = a.length - v.length; if (nas) { out.push(nas); names.push("NA's"); }
    return { vals: out, names };
  }
  function summaryOf(x, W) {
    if (isDF(x)) {
      const blocks = x.cols.map((c, j) => {
        let rows;
        if (c.levels) { const t = c.levels.map((l, k) => [l, c.v.filter(z => z === k + 1).length]); rows = t.slice(0, 6).map(([l, k]) => padR(l, Math.max(...t.map(z => z[0].length))) + ':' + padL(String(k), 3)); }
        else if (c.type === 'character') rows = ['Length:' + c.v.length, 'Class :character', 'Mode  :character'];
        else if (c.type === 'logical') { const b = c.v; rows = ['Mode :logical', 'FALSE:' + b.filter(z => z === false).length, 'TRUE :' + b.filter(z => z === true).length]; }
        else { const s = summaryNums(asNums(c)); const f = fmtNums(s.vals.map(v => signif(v, 4)), 'double', 4); rows = s.names.map((nm, k) => padR(nm, 7) + ':' + f[k] + '  '); }
        const w = Math.max(df_nameW(x.names[j]), ...rows.map(r => r.length));
        return { hd: padL(x.names[j], Math.floor((w + x.names[j].length) / 2)), rows, w };
      });
      const maxR = Math.max(...blocks.map(b => b.rows.length)); const out = []; let cur = [], used = 0; const groups = [];
      blocks.forEach(b => { if (cur.length && used + b.w + 1 > W) { groups.push(cur); cur = []; used = 0; } cur.push(b); used += b.w + 1; }); groups.push(cur);
      groups.forEach(g => { out.push(' ' + g.map(b => padR(b.hd, b.w)).join(' ')); for (let r = 0; r < maxR; r++) out.push(' ' + g.map(b => padR(b.rows[r] || '', b.w)).join(' ')); });
      return out.map(l => l.replace(/\s+$/, '')).join('\n');
    }
    if (isFactor(x)) { const t = mk('integer', x.levels.map((l, k) => x.v.filter(z => z === k + 1).length), { names: x.levels.slice() }); return printVector(t, W); }
    if (isVec(x) && x.type === 'character') return printVector(chr([String(x.v.length), 'character', 'character']).constructor ? mk('character', [String(x.v.length), 'character', 'character'], { names: ['Length', 'Class', 'Mode'] }) : null, W, false);
    if (isVec(x) && x.type === 'logical') { const b = x.v; return printVector(mk('character', ['logical', String(b.filter(z => z === false).length), String(b.filter(z => z === true).length)], { names: ['Mode', 'FALSE', 'TRUE'] }), W, false); }
    if (isVec(x)) { const s = summaryNums(asNums(x)); return printVector(mk('double', s.vals.map(v => signif(v, 4)), { names: s.names }), W); }
    return formatValue(x, W);
  }
  function df_nameW(n) { return n.length; }
  /* =====================================================================
     7. Base builtins
     ===================================================================== */
  const vals = args => args.filter(a => !a.missing);
  const numAgg = (name, f, intKeep) => def(name, (args) => {
    const m = argm(args, ['...', 'na.rm']); const narm = optBool(m['na.rm'], false);
    const all = m._rest.concat(args.filter(a => !a.name && false));
    let xs = []; let allInt = true;
    args.forEach(a => { if (a.name === 'na.rm') return; const v = a.value; if (isDF(v)) rerr('only defined on a data frame with all numeric-alike variables'); if (isVec(v) && (v.type === 'character' || v.levels)) rerr("invalid 'type' (character) of argument"); if (!isVec(v) || v.type === 'double') allInt = false; xs = xs.concat(asNums(v)); });
    void all;
    if (xs.some(x => x === null)) { if (!narm) return mk(intKeep && allInt ? 'integer' : 'double', [null]); xs = xs.filter(x => x !== null); }
    const r = f(xs);
    return mk(intKeep && allInt && Number.isInteger(r) ? 'integer' : 'double', [r]);
  });
  numAgg('sum', xs => xs.reduce((s, x) => s + x, 0), true);
  numAgg('prod', xs => xs.reduce((s, x) => s * x, 1));
  numAgg('mean', xs => xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);
  numAgg('median', xs => { const v = xs.slice().sort((a, b) => a - b); return v.length ? quantile(v, 0.5) : null; });
  numAgg('min', xs => xs.length ? Math.min(...xs) : Infinity, true);
  numAgg('max', xs => xs.length ? Math.max(...xs) : -Infinity, true);
  const variance = xs => { const n = xs.length; if (n < 2) return null; const m = xs.reduce((s, x) => s + x, 0) / n; return xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); };
  numAgg('var', variance);
  numAgg('sd', xs => { const v = variance(xs); return v === null ? null : Math.sqrt(v); });
  numAgg('IQR', xs => { const v = xs.slice().sort((a, b) => a - b); return quantile(v, 0.75) - quantile(v, 0.25); });
  def('range', args => { const v = args.filter(a => a.name !== 'na.rm').flatMap(a => asNums(a.value)).filter(x => x !== null || !optBool(argm(args, ['x', 'na.rm'])['na.rm'], false)); if (v.some(x => x === null)) return dbl([null, null]); return dbl([Math.min(...v), Math.max(...v)]); });
  const math1 = (name, f, keepInt) => def(name, args => { const x = args[0].value; if (!isVec(x) || x.type === 'character') rerr('non-numeric argument to mathematical function'); const r = asNums(x).map(v => v === null ? null : f(v)); return mk(keepInt && (x.type === 'integer' || x.type === 'logical') ? 'integer' : 'double', r, x.names ? { names: x.names } : null); });
  math1('sqrt', Math.sqrt); math1('abs', Math.abs, true); math1('exp', Math.exp); math1('log10', Math.log10); math1('log2', Math.log2);
  math1('floor', Math.floor); math1('ceiling', Math.ceil); math1('trunc', Math.trunc);
  def('log', args => { const m = argm(args, ['x', 'base']); const b = optNum(m.base, Math.E); return dbl(asNums(m.x).map(v => v === null ? null : Math.log(v) / Math.log(b))); });
  def('round', args => { const m = argm(args, ['x', 'digits=0']); const d = optNum(m.digits, 0); const f = Math.pow(10, d); return mk(m.x.type === 'integer' ? 'integer' : 'double', asNums(m.x).map(v => v === null ? null : (() => { const y = v * f; const r = Math.round(y); return (Math.abs(y % 1) === 0.5 ? (r % 2 === 0 ? r : r - 1) : r) / f; })()), m.x.names ? { names: m.x.names } : null); });
  def('signif', args => { const m = argm(args, ['x', 'digits=6']); const d = optNum(m.digits, 6); return dbl(asNums(m.x).map(v => signif(v, d))); });
  def('cumsum', args => { let s = 0; return dbl(asNums(args[0].value).map(v => (s += v))); });
  def('cumprod', args => { let s = 1; return dbl(asNums(args[0].value).map(v => (s *= v))); });
  def('length', args => int([len(args[0].value)]));
  def('c', args => combine(vals(args)));
  def('vector', args => { const m = argm(args, ['mode', 'length']); const n = optNum(m.length, 0); const md = optStr(m.mode, 'logical'); return md === 'list' ? { t: 'list', v: Array(n).fill(NULLV), names: null } : mk(md === 'numeric' ? 'double' : md, Array(n).fill(md === 'character' ? '' : md === 'logical' ? false : 0)); });
  def(['numeric', 'double'], args => dbl(Array(optNum(args[0] && args[0].value, 0)).fill(0)));
  def('integer', args => int(Array(optNum(args[0] && args[0].value, 0)).fill(0)));
  def('character', args => chr(Array(optNum(args[0] && args[0].value, 0)).fill('')));
  def('logical', args => lgl(Array(optNum(args[0] && args[0].value, 0)).fill(false)));
  def('seq', args => {
    const m = argm(args, ['from', 'to', 'by', 'length.out', 'along.with']);
    if (m['along.with']) return int(Array.from({ length: len(m['along.with']) }, (_, i) => i + 1));
    const lo = m['length.out'] ? scalarNum(m['length.out']) : null;
    if (m.from && !m.to && !m.by && lo === null) { const x = m.from; const n = len(x) === 1 ? scalarNum(x) : len(x); return int(Array.from({ length: n }, (_, i) => i + 1)); }
    const from = optNum(m.from, 1);
    if (lo !== null) {
      if (m.by) { const by = scalarNum(m.by); return dbl(Array.from({ length: lo }, (_, i) => from + i * by)); }
      const to = optNum(m.to, from + lo - 1); return dbl(Array.from({ length: lo }, (_, i) => lo === 1 ? from : from + i * (to - from) / (lo - 1)));
    }
    const to = optNum(m.to, 1); const by = m.by ? scalarNum(m.by) : (to >= from ? 1 : -1);
    if (by === 0 || (to - from) / by < 0) rerr("wrong sign in 'by' argument");
    const n = Math.floor((to - from) / by + 1e-10) + 1; if (n > 1e7) rerr('too many elements');
    const allInt = Number.isInteger(from) && Number.isInteger(by) && !(m.by && m.by.type === 'double') && !(m.from && m.from.type === 'double' && m.by);
    const v = Array.from({ length: n }, (_, i) => +(from + i * by).toPrecision(15));
    return (m.by ? (m.from.type === 'integer' && m.by.type === 'integer') : allInt) ? int(v) : dbl(v);
  });
  def('seq_len', args => int(Array.from({ length: scalarNum(args[0].value) }, (_, i) => i + 1)));
  def('seq_along', args => int(Array.from({ length: len(args[0].value) }, (_, i) => i + 1)));
  def('rep', args => {
    const m = argm(args, ['x', 'times', 'each', 'length.out']); const x = m.x;
    const each = optNum(m.each, 1); let v = []; x.v.forEach(e => { for (let k = 0; k < each; k++) v.push(e); });
    if (m.times) { const t = asNums(m.times); if (t.length > 1 && t.length === v.length) { const w = []; v.forEach((e, i) => { for (let k = 0; k < t[i]; k++) w.push(e); }); v = w; } else { const w = []; for (let k = 0; k < t[0]; k++) w.push(...v); v = w; } }
    if (m['length.out']) { const n = scalarNum(m['length.out']); v = Array.from({ length: n }, (_, i) => v[i % v.length]); }
    return vecLike(x, v);
  });
  def('rev', args => { const x = args[0].value; const r = vecLike(x, x.v.slice().reverse()); if (x.names) r.names = x.names.slice().reverse(); return r; });
  def('sort', args => { const m = argm(args, ['x', 'decreasing']); const x = m.x; const d = optBool(m.decreasing, false); const idx = x.v.map((_, i) => i).filter(i => x.v[i] !== null).sort((a, b) => cmpVals(x.v[a], x.v[b]) * (d ? -1 : 1)); return takeVec(x, idx); });
  def('order', args => { const m = argm(args, ['...', 'decreasing']); const d = optBool(m.decreasing, false); const keys = args.filter(a => a.name !== 'decreasing').map(a => a.value); const n = len(keys[0]); return int(Array.from({ length: n }, (_, i) => i).sort((a, b) => { for (const k of keys) { const c = cmpVals(k.v[a], k.v[b]); if (c) return d ? -c : c; } return a - b; }).map(i => i + 1)); });
  def('unique', args => { const x = args[0].value; if (isDF(x)) return distinctDF(x, x.names); const seen = new Set(); const idx = []; x.v.forEach((v, i) => { const k = JSON.stringify(v); if (!seen.has(k)) { seen.add(k); idx.push(i); } }); return takeVec(x, idx); });
  def('which', args => { const x = args[0].value; const r = []; asBools(x).forEach((b, i) => { if (b) r.push(i + 1); }); return int(r); });
  def('which.max', args => { const a = asNums(args[0].value); let bi = -1; a.forEach((v, i) => { if (v !== null && (bi < 0 || v > a[bi])) bi = i; }); return int(bi < 0 ? [] : [bi + 1]); });
  def('which.min', args => { const a = asNums(args[0].value); let bi = -1; a.forEach((v, i) => { if (v !== null && (bi < 0 || v < a[bi])) bi = i; }); return int(bi < 0 ? [] : [bi + 1]); });
  def('any', args => { const b = args.filter(a => a.name !== 'na.rm').flatMap(a => asBools(a.value)); return lgl([b.some(x => x === true) ? true : b.some(x => x === null) ? null : false]); });
  def('all', args => { const b = args.filter(a => a.name !== 'na.rm').flatMap(a => asBools(a.value)); return lgl([b.some(x => x === false) ? false : b.some(x => x === null) ? null : true]); });
  def('is.na', args => { const x = args[0].value; if (isList(x)) return lgl(x.v.map(e => isVec(e) && e.v.length === 1 && e.v[0] === null)); return mk('logical', x.v.map(v => v === null || (typeof v === 'number' && Number.isNaN(v))), x.names ? { names: x.names } : null); });
  def('is.null', args => lgl([args[0].value.t === 'null']));
  def('ifelse', args => {
    const m = argm(args, ['test', 'yes', 'no']); const t = asBools(m.test);
    const type = RANK[m.yes.type] >= RANK[m.no.type] ? m.yes.type : m.no.type; const y = coerce(m.yes.levels ? chr(asStrs(m.yes)) : m.yes, type).v, n = coerce(m.no.levels ? chr(asStrs(m.no)) : m.no, type).v;
    return mk(type, t.map((b, i) => b === null ? null : b ? y[i % y.length] : n[i % n.length]));
  });
  def('if_else', (args, ctx) => B.ifelse.fn(args, ctx));
  def('between', args => { const m = argm(args, ['x', 'left', 'right']); const lo = scalarNum(m.left), hi = scalarNum(m.right); return lgl(asNums(m.x).map(v => v === null ? null : v >= lo && v <= hi)); });
  def('paste', args => pasteImpl(args, ' '));
  def('paste0', args => pasteImpl(args, ''));
  function pasteImpl(args, defSep) {
    const m = argm(args, ['...', 'sep', 'collapse']); const sep = optStr(m.sep, defSep); const col = m.collapse ? scalarStr(m.collapse) : null;
    const parts = args.filter(a => a.name !== 'sep' && a.name !== 'collapse').map(a => asStrs(a.value).map(s => s === null ? 'NA' : s)).filter(p => p.length);
    const n = parts.length ? Math.max(...parts.map(p => p.length)) : 0;
    const out = Array.from({ length: n }, (_, i) => parts.map(p => p[i % p.length]).join(sep));
    return chr(col !== null ? [out.join(col)] : out);
  }
  def('nchar', args => int(asStrs(args[0].value).map(s => s === null ? 2 : s.length)));
  def('toupper', args => chr(asStrs(args[0].value).map(s => s === null ? null : s.toUpperCase())));
  def('tolower', args => chr(asStrs(args[0].value).map(s => s === null ? null : s.toLowerCase())));
  def('substr', args => { const m = argm(args, ['x', 'start', 'stop']); const a = scalarNum(m.start), b = scalarNum(m.stop); return chr(asStrs(m.x).map(s => s === null ? null : s.slice(a - 1, b))); });
  def('format', args => { const m = argm(args, ['x', 'nsmall', 'scientific', 'big.mark']); const x = m.x; if (m.scientific && !truthy(m.scientific)) return chr(asNums(x).map(v => v === null ? 'NA' : Number.isInteger(v) ? BigInt(Math.round(v)).toString() : String(v))); if (m.nsmall) { const d = scalarNum(m.nsmall); return chr(asNums(x).map(v => v.toFixed(Math.max(d, (String(v).split('.')[1] || '').length)))); } return chr(fmtElems(x, false)); });
  def('sprintf', args => { const fmt = scalarStr(args[0].value); const rest = args.slice(1).map(a => a.value); let k = 0; return chr([fmt.replace(/%(\d*)\.?(\d*)([dfsi%])/g, (all, w, p, t) => { if (t === '%') return '%'; const v = rest[k++]; if (t === 's') return scalarStr(v); if (t === 'd' || t === 'i') return String(Math.round(scalarNum(v))); return scalarNum(v).toFixed(p === '' ? 6 : +p); })]); });
  def('class', args => chr(rclass(args[0].value)));
  def('typeof', args => chr([rtypeof(args[0].value)]));
  def('mode', args => { const t = rtypeof(args[0].value); return chr([t === 'double' || t === 'integer' ? 'numeric' : t === 'closure' || t === 'builtin' ? 'function' : t]); });
  def('is.numeric', args => { const x = args[0].value; return lgl([isVec(x) && !x.levels && (x.type === 'double' || x.type === 'integer')]); });
  def('is.character', args => lgl([isVec(args[0].value) && args[0].value.type === 'character']));
  def('is.logical', args => lgl([isVec(args[0].value) && args[0].value.type === 'logical']));
  def('is.integer', args => lgl([isVec(args[0].value) && args[0].value.type === 'integer' && !args[0].value.levels]));
  def('is.double', args => lgl([isVec(args[0].value) && args[0].value.type === 'double']));
  def('is.factor', args => lgl([isFactor(args[0].value)]));
  def('is.function', args => lgl([isFn(args[0].value)]));
  def('is.data.frame', args => lgl([isDF(args[0].value)]));
  def('is.list', args => lgl([isList(args[0].value) || isDF(args[0].value)]));
  def('is.vector', args => lgl([isVec(args[0].value) && !args[0].value.levels || isList(args[0].value)]));
  def(['as.numeric', 'as.double'], args => { const x = args[0].value; const r = dbl(asNums(x)); if (isVec(x) && x.type === 'character' && r.v.some((v, i) => v === null && x.v[i] !== null)) S_warn('NAs introduced by coercion'); return r; });
  def('as.integer', args => coerce(args[0].value.levels ? int(args[0].value.v) : args[0].value, 'integer'));
  def('as.character', args => chr(asStrs(args[0].value)));
  def('as.logical', args => lgl(asBools(args[0].value)));
  def(['factor', 'as.factor'], args => {
    const m = argm(args, ['x', 'levels', 'labels', 'ordered']); const x = m.x || chr([]);
    if (isFactor(x) && !m.levels) return x;
    const s = asStrs(x);
    let lv = m.levels ? asStrs(m.levels) : Array.from(new Set(s.filter(v => v !== null))).sort((a, b) => (x.type === 'character' ? (a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : a < b ? -1 : 1) : asNums(chr([a]))[0] - asNums(chr([b]))[0]));
    const codes = s.map(v => { const i = lv.indexOf(v); return i < 0 ? null : i + 1; });
    if (m.labels) lv = asStrs(m.labels);
    return mk('integer', codes, { levels: lv });
  });
  def('levels', args => { const x = args[0].value; return x.levels ? chr(x.levels.slice()) : NULLV; });
  def('nlevels', args => int([args[0].value.levels ? args[0].value.levels.length : 0]));
  def('droplevels', args => { const x = args[0].value; if (!x.levels) return x; const used = x.levels.filter((l, k) => x.v.includes(k + 1)); return B.factor.fn([{ value: chr(asStrs(x)) }, { name: 'levels', value: chr(used) }]); });
  def('table', args => {
    const xs = args.filter(a => !a.name).map(a => a.value);
    if (xs.length !== 1) rerr('only one-way tables are supported in this practice console');
    let x = xs[0]; if (isDF(x)) x = x.cols[0];
    const s = asStrs(x);
    const lv = x.levels ? x.levels : Array.from(new Set(s.filter(v => v !== null))).sort((a, b) => x.type === 'character' ? (a.toLowerCase() < b.toLowerCase() ? -1 : 1) : +a - +b);
    const r = mk('integer', lv.map(l => s.filter(v => v === l).length), { names: lv.slice(), cls: ['table'] });
    r.dimname = args[0].ast && args[0].ast.k === 'id' ? args[0].ast.name : ''; return r;
  });
  def('names', args => { const x = args[0].value; if (isDF(x)) return chr(x.names.slice()); if (x.names) return chr(x.names.slice()); return NULLV; });
  def('colnames', args => { const x = args[0].value; if (isDF(x)) return chr(x.names.slice()); return NULLV; });
  def('rownames', args => { const x = args[0].value; if (isDF(x)) return chr(x.rownames ? x.rownames.slice() : Array.from({ length: x.nrow }, (_, i) => String(i + 1))); return NULLV; });
  def('nrow', args => { const x = args[0].value; return isDF(x) ? int([x.nrow]) : x.dim ? int([x.dim[0]]) : NULLV; });
  def('ncol', args => { const x = args[0].value; return isDF(x) ? int([x.names.length]) : x.dim ? int([x.dim[1]]) : NULLV; });
  def('NROW', args => { const x = args[0].value; return int([isDF(x) ? x.nrow : len(x)]); });
  def('dim', args => { const x = args[0].value; return isDF(x) ? int([x.nrow, x.names.length]) : x.dim ? int(x.dim.slice()) : NULLV; });
  def('matrix', args => {
    const m = argm(args, ['data', 'nrow', 'ncol', 'byrow']); const d = m.data || lgl([null]); const n = d.v.length;
    let nr = m.nrow ? scalarNum(m.nrow) : null, nc = m.ncol ? scalarNum(m.ncol) : null;
    if (nr === null && nc === null) { nr = n; nc = 1; } else if (nr === null) nr = Math.ceil(n / nc); else if (nc === null) nc = Math.ceil(n / nr);
    const v = new Array(nr * nc); const byrow = optBool(m.byrow, false);
    for (let i = 0; i < nr * nc; i++) { const r = byrow ? Math.floor(i / nc) : i % nr, c = byrow ? i % nc : Math.floor(i / nr); v[c * nr + r] = d.v[i % n]; }
    return mk(d.type, v, { dim: [nr, nc] });
  });
  def('t', args => { const x = args[0].value; if (!x.dim) return mk(x.type, x.v.slice(), { dim: [1, x.v.length] }); const [nr, nc] = x.dim; const v = []; for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) v[r * nc + c] = x.v[c * nr + r]; const out = []; for (let c2 = 0; c2 < nr; c2++) for (let r2 = 0; r2 < nc; r2++) out[c2 * nc + r2] = x.v[r2 * nr + c2]; return mk(x.type, out, { dim: [nc, nr] }); });
  def('list', args => ({ t: 'list', v: args.map(a => a.value), names: args.some(a => a.name) ? args.map(a => a.name || '') : null }));
  def('unlist', args => { const x = args[0].value; if (!isList(x)) return x; return combine(x.v.map((e, i) => ({ name: x.names ? x.names[i] : null, value: e }))); });
  def('lapply', (args, ctx) => { const m = argm(args, ['X', 'FUN']); const X = m.X; const items = isList(X) ? X.v : isDF(X) ? X.cols : X.v.map((_, i) => sub1(X, i)); return { t: 'list', v: items.map(e => callFn(m.FUN, [{ value: e }].concat(m._rest), ctx.env, ctx.S, 'FUN')), names: isList(X) ? X.names : isDF(X) ? X.names : X.names || null }; });
  def('sapply', (args, ctx) => { const l = B.lapply.fn(args, ctx); if (l.v.every(e => isVec(e) && e.v.length === 1)) { const r = combine(l.v.map(e => ({ value: e }))); const X = args[0].value; if (isVec(X) && X.type === 'character' && !X.names) r.names = X.v.slice(); else if (l.names) r.names = l.names; return r; } return l; });
  def('vapply', (args, ctx) => B.sapply.fn(args.filter((a, i) => i !== 2 && a.name !== 'FUN.VALUE'), ctx));
  def('Reduce', (args, ctx) => { const m = argm(args, ['f', 'x']); const items = isList(m.x) ? m.x.v : m.x.v.map((_, i) => sub1(m.x, i)); return items.reduce((acc, e) => callFn(m.f, [{ value: acc }, { value: e }], ctx.env, ctx.S, 'f')); });
  def('do.call', (args, ctx) => { const f = typeof args[0].value === 'object' && isFn(args[0].value) ? args[0].value : (ctx.env.getFn(scalarStr(args[0].value)) || B[scalarStr(args[0].value)]); const l = args[1].value; return callFn(f, l.v.map((e, i) => ({ name: l.names ? l.names[i] || null : null, value: e })), ctx.env, ctx.S, 'f'); });
  def('identical', args => lgl([JSON.stringify(stripR(args[0].value)) === JSON.stringify(stripR(args[1].value))]));
  def('all.equal', args => { const a = asNums(args[0].value), b = asNums(args[1].value); return lgl([a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1.5e-8 * Math.max(1, Math.abs(x)))]); });
  function stripR(x) { return x && x.t === 'vec' ? { type: x.type, v: x.v, levels: x.levels || null } : x; }
  def('invisible', args => args.length ? args[0].value : NULLV, { invisible: true });
  def('print', (args, ctx) => { const x = args[0].value; ctx.S.printValue(x); return x; }, { invisible: true });
  def('cat', (args, ctx) => {
    const m = argm(args, ['...', 'sep']); const sep = optStr(m.sep, ' ');
    const parts = args.filter(a => a.name !== 'sep' && a.name !== 'fill').flatMap(a => { const x = a.value; if (x.t === 'null') return []; if (!isVec(x)) rerr("argument 1 (type '" + rtypeof(x) + "') cannot be handled by 'cat'"); return x.type === 'double' ? x.v.map(v => v === null ? 'NA' : numStr(+v.toPrecision(7))) : asStrs(x).map(s => s === null ? 'NA' : s); });
    ctx.S.write(parts.join(sep).replace(/\n /g, '\n'), 'out', true); return NULLV;
  }, { invisible: true });
  def('message', (args, ctx) => { ctx.S.write(args.map(a => asStrs(a.value).join('')).join(''), 'msg'); return NULLV; }, { invisible: true });
  def('warning', (args, ctx) => { ctx.S.write('Warning message:\n' + args.map(a => asStrs(a.value).join('')).join(''), 'msg'); return NULLV; }, { invisible: true });
  def('stop', args => rerr(args.map(a => asStrs(a.value).join('')).join('')));
  def('return', args => { throw new Signal('return', args.length ? args[0].value : NULLV); });
  const lookFlag = (x, ctx) => { if (isDF(x) && x.names.includes('manufacturer')) ctx.S.flags.lookedMpg = true; };
  def('str', (args, ctx) => { lookFlag(args[0].value, ctx); ctx.S.write(strOf(args[0].value)); return NULLV; }, { invisible: true });
  def('summary', (args, ctx) => { lookFlag(args[0].value, ctx); ctx.S.write(summaryOf(args[0].value, ctx.S.width())); return NULLV; }, { invisible: true });
  def('glimpse', (args, ctx) => { const x = args[0].value; lookFlag(x, ctx); if (!isDF(x)) { ctx.S.write(strOf(x)); return x; } ctx.S.write(glimpseOf(x, ctx.S.width())); return x; }, { invisible: true });
  def('head', args => { const m = argm(args, ['x', 'n']); const n = optNum(m.n, 6); return headTail(m.x, n, true); });
  def('tail', args => { const m = argm(args, ['x', 'n']); const n = optNum(m.n, 6); return headTail(m.x, n, false); });
  function headTail(x, n, head) {
    const N = isDF(x) ? x.nrow : len(x); const k = n < 0 ? Math.max(0, N + n) : Math.min(n, N);
    const idx = head ? Array.from({ length: k }, (_, i) => i) : Array.from({ length: k }, (_, i) => N - k + i);
    if (isDF(x)) { const r = dfRows(x, idx); if (!x.tibble && !head && !x.rownames) r.rownames = idx.map(i => String(i + 1)); return r; }
    if (isList(x)) return { t: 'list', v: idx.map(i => x.v[i]), names: x.names ? idx.map(i => x.names[i]) : null };
    const r = takeVec(x, idx); if (x.names) r.names = idx.map(i => x.names[i]); return r;
  }
  def('library', (args, ctx) => {
    const a = args[0]; if (!a || !a.value) rerr('argument "package" is missing'); const nm = a.value.k === 'id' ? a.value.name : a.value.k === 'str' ? a.value.v : scalarStr(evalIn(a.value, ctx.env, ctx.S));
    const known = ['tidyverse', 'dplyr', 'ggplot2', 'tibble', 'tidyr', 'readr', 'purrr', 'stringr', 'forcats', 'datasets', 'stats', 'base'];
    if (!known.includes(nm)) rerr("there is no package called '" + nm + "' in this practice console (only tidyverse / dplyr / ggplot2 are simulated)");
    ctx.S.flags.libs.add(nm);
    if (nm === 'tidyverse') ['dplyr', 'ggplot2', 'tibble', 'tidyr', 'readr', 'purrr', 'stringr', 'forcats'].forEach(p => ctx.S.flags.libs.add(p));
    return NULLV;
  }, { invisible: true, nse: true });
  B.require = B.library;
  def('install.packages', (args, ctx) => { ctx.S.write('(practice console) Packages are pre-installed here. In real RStudio this downloads from CRAN — you only need it once per computer.', 'msg'); return NULLV; }, { invisible: true });
  def('help', (args, ctx) => { const a = args[0]; if (!a || !a.value) { ctx.S.help('ggplot'); return NULLV; } const nm = a.value.k === 'id' ? a.value.name : a.value.k === 'str' ? a.value.v : '?'; ctx.S.help(nm); return NULLV; }, { invisible: true, nse: true });
  def('View', (args, ctx) => { const x = args[0].value; const nm = args[0].ast ? deparse(args[0].ast) : 'x'; ctx.S.flags.viewed.add(nm); ctx.S.view(x, nm); return NULLV; }, { invisible: true });
  def('data', (args, ctx) => NULLV, { invisible: true });
  def(['data.frame'], args => makeDataFrame(args, false));
  def(['tibble', 'tribble_'], args => makeDataFrame(args, true));
  def(['as_tibble', 'as.tibble'], args => { const x = args[0].value; if (isDF(x)) return Object.assign({}, x, { tibble: true, rownames: null, groups: x.groups }); if (isList(x)) return makeDataFrame(x.v.map((e, i) => ({ name: x.names[i], value: e })), true); rerr('cannot convert to tibble'); });
  def('as.data.frame', args => { const x = args[0].value; if (isDF(x)) return Object.assign({}, x, { tibble: false, groups: null }); if (isList(x)) return makeDataFrame(x.v.map((e, i) => ({ name: x.names[i], value: e })), false); rerr('cannot convert to data.frame'); });
  def('set.seed', (args, ctx) => { ctx.S.seed = scalarNum(args[0].value); ctx.S.rand = SG.rng(ctx.S.seed * 7919 + 13); return NULLV; }, { invisible: true });
  def('runif', (args, ctx) => { const m = argm(args, ['n', 'min', 'max']); const lo = optNum(m.min, 0), hi = optNum(m.max, 1); return dbl(Array.from({ length: scalarNum(m.n) }, () => lo + ctx.S.rand() * (hi - lo))); });
  def('rnorm', (args, ctx) => { const m = argm(args, ['n', 'mean', 'sd']); const mu = optNum(m.mean, 0), sd = optNum(m.sd, 1); return dbl(Array.from({ length: scalarNum(m.n) }, () => mu + sd * SG.randn(ctx.S.rand))); });
  def('sample', (args, ctx) => { const m = argm(args, ['x', 'size', 'replace']); let x = m.x; if (len(x) === 1 && x.type !== 'character') x = int(Array.from({ length: scalarNum(x) }, (_, i) => i + 1)); const n = optNum(m.size, len(x)); const rep = optBool(m.replace, false); const pool = x.v.map((_, i) => i); const out = []; for (let i = 0; i < n; i++) { if (!pool.length) rerr('cannot take a sample larger than the population when \'replace = FALSE\''); const j = Math.floor(ctx.S.rand() * pool.length); out.push(pool[j]); if (!rep) pool.splice(j, 1); } return takeVec(x, out); });
  def('Sys.time', () => chr([new Date().toISOString()]));
  def('nargs', () => int([0]));
  def('setdiff', args => { const b = new Set(asStrs(args[1].value)); const x = args[0].value; const seen = new Set(); return takeVec(x, x.v.map((_, i) => i).filter(i => { const s = asStrs(sub1(x, i))[0]; if (b.has(s) || seen.has(s)) return false; seen.add(s); return true; })); });
  def('union', args => B.unique.fn([{ value: combine(args.map(a => ({ value: a.value }))) }]));
  def('intersect', args => { const b = new Set(asStrs(args[1].value)); const x = args[0].value; return B.unique.fn([{ value: takeVec(x, x.v.map((_, i) => i).filter(i => b.has(asStrs(sub1(x, i))[0]))) }]); });
  def('max_', () => NULLV);
  def('rm', (args, ctx) => { args.forEach(a => { if (a.ast && a.ast.k === 'id') ctx.S.global.vars.delete(a.ast.name); }); return NULLV; }, { invisible: true });
  def('exists', (args, ctx) => lgl([ctx.env.get(scalarStr(args[0].value)) !== undefined]));
  def('ls', (args, ctx) => chr(Array.from(ctx.S.global.vars.keys()).sort()));
  def('nchar_', () => NULLV);
  def('quantile', args => { const m = argm(args, ['x', 'probs']); const v = asNums(m.x).filter(x => x !== null).sort((a, b) => a - b); const p = m.probs ? asNums(m.probs) : [0, 0.25, 0.5, 0.75, 1]; return mk('double', p.map(q => quantile(v, q)), { names: p.map(q => numStr(q * 100) + '%') }); });
  def('cor', args => { const a = asNums(args[0].value), b = asNums(args[1].value); const n = a.length; const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n; let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return dbl([sab / Math.sqrt(saa * sbb)]); });
  def('vars', args => ({ t: 'list', v: args.map(a => a.value), names: null, isVars: true }), { nse: true });
  /* =====================================================================
     8. dplyr (non-standard evaluation via a data mask)
     ===================================================================== */
  function maskEnv(df, idx, parent, extra) {
    const e = new Env(parent);
    df.names.forEach((n, j) => e.set(n, idx ? takeVec(df.cols[j], idx) : df.cols[j]));
    e.set('.__n', int([idx ? idx.length : df.nrow]));
    e.set('.data', idx ? dfRows(df, idx) : df);
    if (extra) Object.keys(extra).forEach(k => e.set(k, extra[k]));
    return e;
  }
  def('n', (args, ctx) => { const v = ctx.env.get('.__n'); if (!v) rerr('Must only be used inside data-masking verbs like `mutate()`, `filter()`, and `group_by()`.'); return v; });
  def('n_distinct', args => int([new Set(args.flatMap(a => asStrs(a.value).map(String))).size]));
  def('first', args => { const x = args[0].value; return takeVec(x, [0]); });
  def('last', args => { const x = args[0].value; return takeVec(x, [x.v.length - 1]); });
  def('nth', args => { const x = args[0].value; const n = scalarNum(args[1].value); return takeVec(x, [n > 0 ? n - 1 : x.v.length + n]); });
  def('desc', args => { const x = args[0].value; if (x.type === 'character' || x.levels) rerr('desc() on text: use arrange(desc(col)) directly'); return dbl(asNums(x).map(v => v === null ? null : -v)); });
  def('row_number', (args, ctx) => int(Array.from({ length: scalarNum(ctx.env.get('.__n')) }, (_, i) => i + 1)));
  def('case_when', (args, ctx) => {
    const n = ctx.env.get('.__n') ? scalarNum(ctx.env.get('.__n')) : null;
    const pairs = args.map(a => { const f = a.value.k === '.value' ? a.value.v : evalNode(a.value, ctx.env, ctx.S); if (f.t !== 'formula') rerr('Each argument of case_when() must be a two-sided formula: condition ~ value'); return f; });
    let out = null, type = 'logical';
    const res = pairs.map(f => ({ c: asBools(evalNode(f.lhs, f.env, ctx.S)), v: evalNode(f.rhs, f.env, ctx.S) }));
    res.forEach(r => { if (RANK[r.v.type] > RANK[type]) type = r.v.type; });
    const N = n || Math.max(...res.map(r => r.c.length));
    out = new Array(N).fill(null); const done = new Array(N).fill(false);
    res.forEach(r => { const vv = coerce(r.v, type).v; for (let i = 0; i < N; i++) if (!done[i] && r.c[i % r.c.length] === true) { out[i] = vv[i % vv.length]; done[i] = true; } });
    return mk(type, out);
  }, { nse: true });

  function nseArgs(rawArgs, ctx) { // first arg evaluated (data), others kept as AST
    if (!rawArgs.length) rerr('argument ".data" is missing, with no default');
    const first = rawArgs[0]; const data = first.value.k === '.value' ? first.value.v : evalNode(first.value, ctx.env, ctx.S);
    if (!isDF(data)) rerr('no applicable method for this verb applied to an object of class "' + rclass(data)[0] + '" (the first argument must be a data frame)');
    return { data, rest: rawArgs.slice(1) };
  }
  const evalIn = (ast, env, S) => ast.k === '.value' ? ast.v : evalNode(ast, env, S);
  function colMissing(name, df) { return 'object \'' + name + "' not found. Column `" + name + '` doesn\'t exist in the data — available columns: ' + df.names.join(', '); }
  function withMaskErrors(df, fn) { try { return fn(); } catch (e) { if (e instanceof RError) { const m = /^object '([^']+)' not found$/.exec(e.message); if (m) e.message = colMissing(m[1], df); } throw e; } }

  def('filter', (raw, ctx) => {
    const { data, rest } = nseArgs(raw, ctx);
    const keep = new Array(data.nrow).fill(true);
    withMaskErrors(data, () => groupIndex(data).forEach(g => {
      const env = maskEnv(data, g.idx, ctx.env);
      rest.forEach(a => {
        if (a.name) rerr('We detected a named input. This usually means that you\'ve used `=` instead of `==`. Did you mean `' + a.name + ' == ' + deparse(a.value) + '`?');
        const b = asBools(evalIn(a.value, env, ctx.S));
        if (b.length !== 1 && b.length !== g.idx.length) rerr('..1 must be of size ' + g.idx.length + ' or 1, not size ' + b.length + '.');
        g.idx.forEach((ri, k) => { if (b[b.length === 1 ? 0 : k] !== true) keep[ri] = false; });
      });
    }));
    return dfRows(data, keep.map((k, i) => k ? i : -1).filter(i => i >= 0));
  }, { nse: true });

  function assembleCol(pieces, n) { // pieces: [{idx, val}]
    let type = 'logical'; let levels = null;
    pieces.forEach(p => { if (p.val.levels) levels = p.val.levels; const ty = p.val.levels ? 'integer' : p.val.type; if (RANK[ty] > RANK[type]) type = ty; });
    const v = new Array(n).fill(null);
    pieces.forEach(p => { const vv = p.val.levels ? p.val.v : coerce(p.val, type).v; if (vv.length !== 1 && vv.length !== p.idx.length) rerr('`' + p.name + '` must be size ' + p.idx.length + ' or 1, not ' + vv.length + '.'); p.idx.forEach((ri, k) => { v[ri] = vv[vv.length === 1 ? 0 : k]; }); });
    return mk(type, v, levels ? { levels } : null);
  }
  function mutateImpl(data, rest, ctx) {
    let df = data;
    const groups = groupIndex(data);
    rest.forEach(a => {
      const name = a.name || deparse(a.value);
      const pieces = [];
      withMaskErrors(df, () => groups.forEach(g => { const env = maskEnv(df, g.idx, ctx.env); const val = evalIn(a.value, env, ctx.S); if (val.t === 'null') { pieces.push(null); return; } if (!isVec(val)) rerr('`' + name + '` must be a vector, not a ' + rclass(val)[0] + '.'); pieces.push({ idx: g.idx, val, name }); }));
      if (pieces.some(p => p === null)) { df = setDollar(df, name, NULLV); return; }
      df = setDollar(df, name, assembleCol(pieces, df.nrow));
    });
    return df;
  }
  def('mutate', (raw, ctx) => { const { data, rest } = nseArgs(raw, ctx); return mutateImpl(data, rest.filter(a => !(a.name && a.name[0] === '.')), ctx); }, { nse: true });
  def('transmute', (raw, ctx) => { const { data, rest } = nseArgs(raw, ctx); const df = mutateImpl(data, rest, ctx); const keep = (data.groups || []).concat(rest.map(a => a.name || deparse(a.value))); return selectCols(df, keep.filter((k, i) => keep.indexOf(k) === i)); }, { nse: true });
  function selectCols(df, names) { const r = mkDF(names, names.map(n => dfCol(df, n)), { tibble: df.tibble, groups: df.groups, rownames: df.rownames }); r.nrow = df.nrow; return r; }

  function summariseImpl(data, rest, ctx) {
    const gs = data.groups || []; const groups = groupIndex(data);
    const outNames = gs.slice(); const colsPieces = {};
    const rows = groups.map(g => {
      const env = maskEnv(data, g.idx, ctx.env); const row = {};
      withMaskErrors(data, () => rest.forEach(a => {
        if (a.name && a.name[0] === '.') return;
        const name = a.name || deparse(a.value); const val = evalIn(a.value, env, ctx.S);
        if (!isVec(val) || val.v.length !== 1) rerr('`' + name + '` must be size 1, not ' + len(val) + '. (Use reframe() in real R for multi-row results.)');
        row[name] = val; env.set(name, val); if (!outNames.includes(name)) outNames.push(name);
      }));
      return row;
    });
    const cols = outNames.map((n, j) => {
      if (j < gs.length) { const src = dfCol(data, n); return takeVec(src, groups.map(g => g.idx[0])); }
      return assembleCol(rows.map((r, i) => ({ idx: [i], val: r[n], name: n })), rows.length);
    });
    const df = mkDF(outNames, cols, { tibble: true }); df.nrow = groups.length;
    const by = raw_groups_drop(gs, rest, ctx);
    df.groups = by.length ? by : null;
    if (gs.length > 1 && !rest.some(a => a.name === '.groups')) ctx.S.write('`summarise()` has grouped output by ' + by.map(b => "'" + b + "'").join(', ') + '. You can override using the `.groups` argument.', 'msg');
    return df;
  }
  function raw_groups_drop(gs, rest, ctx) {
    const g = rest.find(a => a.name === '.groups'); const mode = g ? scalarStr(evalIn(g.value, ctx.env, ctx.S)) : 'drop_last';
    if (mode === 'drop') return []; if (mode === 'keep') return gs.slice(); return gs.slice(0, -1);
  }
  def(['summarise', 'summarize'], (raw, ctx) => { const { data, rest } = nseArgs(raw, ctx); return summariseImpl(data, rest, ctx); }, { nse: true });

  def('group_by', (raw, ctx) => {
    let { data, rest } = nseArgs(raw, ctx);
    const add = rest.find(a => a.name === '.add'); rest = rest.filter(a => a.name !== '.add');
    const comp = rest.filter(a => a.name || a.value.k !== 'id');
    if (comp.length) data = mutateImpl(Object.assign({}, data, { groups: null }), comp, ctx);
    const names = rest.map(a => a.name || (a.value.k === 'id' ? a.value.name : deparse(a.value)));
    names.forEach(n => { if (!data.names.includes(n)) rerr("Must group by variables found in `.data`.\n✖ Column `" + n + "` is not found."); });
    const gs = (add && truthy(evalIn(add.value, ctx.env, ctx.S)) ? (data.groups || []) : []).concat(names);
    return Object.assign({}, data, { tibble: true, groups: gs.length ? gs : null });
  }, { nse: true });
  def('ungroup', args => Object.assign({}, args[0].value, { groups: null }));
  def('group_vars', args => chr((args[0].value.groups || []).slice()));

  def('arrange', (raw, ctx) => {
    const { data, rest } = nseArgs(raw, ctx);
    const env = maskEnv(data, null, ctx.env);
    const keys = withMaskErrors(data, () => rest.filter(a => !a.name).map(a => {
      let ast = a.value, desc = false;
      if (ast.k === 'call' && ast.fn.k === 'id' && ast.fn.name === 'desc') { desc = true; ast = ast.args[0].value; }
      if (ast.k === 'un' && ast.op === '-') { desc = true; ast = ast.e; }
      const v = evalIn(ast, env, ctx.S); if (!isVec(v) || v.v.length !== data.nrow) rerr('arrange() keys must be columns (length ' + data.nrow + ')');
      return { v: v.levels ? v.v : v.type === 'logical' ? asNums(v) : v.v, desc };
    }));
    const idx = Array.from({ length: data.nrow }, (_, i) => i).sort((a, b) => {
      for (const k of keys) { const x = k.v[a], y = k.v[b]; if (x === y) continue; if (x === null) return 1; if (y === null) return -1; const c = cmpVals(x, y); if (c) return k.desc ? -c : c; }
      return a - b;
    });
    return dfRows(data, idx);
  }, { nse: true });

  /* tidyselect */
  function selectPositions(df, asts, ctx, allowRename) {
    const names = df.names; let out = []; const renames = {};
    const env = maskEnv(df, [], ctx.env);
    function resolve(ast) {
      if (ast.k === '.value') { const v = ast.v; return isVec(v) && v.type === 'character' ? v.v.map(n => need(n)) : asNums(v).map(k => k - 1); }
      if (ast.k === 'id') { if (names.includes(ast.name)) return [names.indexOf(ast.name)]; const v = ctx.env.get(ast.name); if (v && isVec(v) && v.type === 'character') return v.v.map(need); return [need(ast.name)]; }
      if (ast.k === 'str') return [need(ast.v)];
      if (ast.k === 'num') return [ast.v - 1];
      if (ast.k === 'paren') return resolve(ast.e);
      if (ast.k === 'bin' && ast.op === ':') { const a = resolve(ast.l)[0], b = resolve(ast.r)[0]; const r = []; for (let k = a; a <= b ? k <= b : k >= b; k += a <= b ? 1 : -1) r.push(k); return r; }
      if (ast.k === 'un' && ast.op === '-') return { neg: resolve(ast.e) };
      if (ast.k === 'un' && ast.op === '!') return { neg: resolve(ast.e) };
      if (ast.k === 'call' && ast.fn.k === 'id') {
        const f = ast.fn.name, arg = ast.args[0] ? ast.args[0].value : null;
        const s = () => scalarStr(evalNode(arg, ctx.env, ctx.S));
        const pick = p => names.map((n, i) => p(n) ? i : -1).filter(i => i >= 0);
        if (f === 'c') { let r = []; ast.args.forEach(a => { const x = resolve(a.value); if (x.neg) rerr('c(-a) style negation inside c() is not supported here; use -c(a, b)'); r = r.concat(x.filter(k => !r.includes(k))); }); return r; }
        if (f === 'starts_with') return pick(n => n.startsWith(s()));
        if (f === 'ends_with') return pick(n => n.endsWith(s()));
        if (f === 'contains') return pick(n => n.includes(s()));
        if (f === 'matches') { const re = new RegExp(s()); return pick(n => re.test(n)); }
        if (f === 'everything') return names.map((_, i) => i);
        if (f === 'last_col') return [names.length - 1];
        if (f === 'all_of' || f === 'any_of') { const v = asStrs(evalNode(arg, ctx.env, ctx.S)); return f === 'all_of' ? v.map(need) : v.filter(n => names.includes(n)).map(n => names.indexOf(n)); }
        if (f === 'where') { const fn = evalNode(arg, ctx.env, ctx.S); return names.map((n, i) => truthy(callFn(fn, [{ value: df.cols[i] }], ctx.env, ctx.S, 'where')) ? i : -1).filter(i => i >= 0); }
      }
      const v = evalNode(ast, env, ctx.S); if (isVec(v) && v.type === 'character') return v.v.map(need); if (isVec(v)) return asNums(v).map(k => k - 1);
      rerr('Can\'t select columns with `' + deparse(ast) + '`.');
    }
    function need(n) { const i = names.indexOf(n); if (i < 0) rerr("Can't select columns that don't exist.\n✖ Column `" + n + "` doesn't exist."); return i; }
    asts.forEach((a, k) => {
      const r = resolve(a.value);
      if (r.neg) { if (k === 0 && !out.length) out = names.map((_, i) => i); out = out.filter(i => !r.neg.includes(i)); return; }
      r.forEach(i => { if (!out.includes(i)) out.push(i); });
      if (a.name && allowRename) { if (r.length !== 1) rerr('rename needs one column'); renames[r[0]] = a.name; }
    });
    return { pos: out, renames };
  }
  def('select', (raw, ctx) => {
    const { data, rest } = nseArgs(raw, ctx);
    const { pos, renames } = selectPositions(data, rest, ctx, true);
    let p = pos.slice();
    (data.groups || []).forEach(g => { const i = data.names.indexOf(g); if (!p.includes(i)) { p.unshift(i); ctx.S.write('Adding missing grouping variables: `' + g + '`', 'msg'); } });
    const r = mkDF(p.map(i => renames[i] || data.names[i]), p.map(i => data.cols[i]), { tibble: data.tibble, groups: data.groups, rownames: data.rownames }); r.nrow = data.nrow; return r;
  }, { nse: true });
  def('rename', (raw, ctx) => {
    const { data, rest } = nseArgs(raw, ctx); const names = data.names.slice();
    rest.forEach(a => { if (!a.name) rerr('All renaming inputs must be named: new_name = old_name'); const { pos } = selectPositions(data, [{ value: a.value }], ctx); names[pos[0]] = a.name; });
    return Object.assign({}, data, { names, groups: data.groups ? data.groups.map(g => names[data.names.indexOf(g)]) : null });
  }, { nse: true });
  def('relocate', (raw, ctx) => { const { data, rest } = nseArgs(raw, ctx); const { pos } = selectPositions(data, rest.filter(a => !a.name), ctx); const order = pos.concat(data.names.map((_, i) => i).filter(i => !pos.includes(i))); const r = mkDF(order.map(i => data.names[i]), order.map(i => data.cols[i]), { tibble: data.tibble, groups: data.groups }); r.nrow = data.nrow; return r; }, { nse: true });
  def('pull', (raw, ctx) => {
    const { data, rest } = nseArgs(raw, ctx);
    if (!rest.length) return data.cols[data.cols.length - 1];
    const a = rest[0].value; if (a.k === 'num') return data.cols[a.v > 0 ? a.v - 1 : data.cols.length + a.v];
    const { pos } = selectPositions(data, [rest[0]], ctx); return data.cols[pos[0]];
  }, { nse: true });

  function sliceRows(data, ctx, pick) { // pick(groupIdx) -> subset of indices (in output order)
    const out = []; groupIndex(data).forEach(g => pick(g.idx).forEach(i => out.push(i)));
    return dfRows(data, out);
  }
  function sliceN(rest, ctx, gsize) {
    const m = {}; rest.forEach(a => { if (a.name) m[a.name] = evalIn(a.value, ctx.env, ctx.S); });
    if (m.prop) return Math.floor(scalarNum(m.prop) * gsize);
    if (rest.some(a => !a.name && a.value.k === 'num') && !m.n) rerr('`n` must be explicitly named. ℹ Did you mean `slice_head(n = ' + rest.find(a => !a.name).value.v + ')`?');
    return m.n ? scalarNum(m.n) : 1;
  }
  def('slice_head', (raw, ctx) => { const { data, rest } = nseArgs(raw, ctx); return sliceRows(data, ctx, idx => idx.slice(0, Math.max(0, sliceN(rest, ctx, idx.length)))); }, { nse: true });
  def('slice_tail', (raw, ctx) => { const { data, rest } = nseArgs(raw, ctx); return sliceRows(data, ctx, idx => { const n = sliceN(rest, ctx, idx.length); return idx.slice(Math.max(0, idx.length - n)); }); }, { nse: true });
  function sliceMaxMin(isMax) {
    return (raw, ctx) => {
      const { data, rest } = nseArgs(raw, ctx);
      const ob = rest.find(a => !a.name || a.name === 'order_by'); if (!ob) rerr('`order_by` is absent but must be supplied.');
      const wt = rest.find(a => a.name === 'with_ties'); const ties = wt ? truthy(evalIn(wt.value, ctx.env, ctx.S)) : true;
      const restN = rest.filter(a => a !== ob);
      return sliceRows(data, ctx, idx => {
        const env = maskEnv(data, idx, ctx.env); const v = asNums(withMaskErrors(data, () => evalIn(ob.value, env, ctx.S)));
        const n = Math.min(sliceN(restN, ctx, idx.length), idx.length);
        const order = idx.map((ri, k) => k).filter(k => v[k] !== null).sort((a, b) => (isMax ? v[b] - v[a] : v[a] - v[b]) || a - b);
        let take = order.slice(0, n);
        if (ties && n > 0 && n < order.length) { const cut = v[order[n - 1]]; take = order.filter(k => isMax ? v[k] >= cut : v[k] <= cut); }
        return take.map(k => idx[k]);
      });
    };
  }
  def('slice_max', sliceMaxMin(true), { nse: true });
  def('slice_min', sliceMaxMin(false), { nse: true });
  def('slice', (raw, ctx) => { const { data, rest } = nseArgs(raw, ctx); return sliceRows(data, ctx, idx => { const pos = rest.flatMap(a => resolveIdx({ value: evalIn(a.value, maskEnv(data, idx, ctx.env), ctx.S) }, idx.length, null)); return pos.filter(p => p !== null && p < idx.length).map(p => idx[p]); }); }, { nse: true });
  def('count', (raw, ctx) => {
    const { data, rest } = nseArgs(raw, ctx);
    const opt = {}; rest.filter(a => a.name === 'sort' || a.name === 'name').forEach(a => { opt[a.name] = evalIn(a.value, ctx.env, ctx.S); });
    const gargs = rest.filter(a => a.name !== 'sort' && a.name !== 'name' && a.name !== 'wt');
    let g = gargs.length ? B.group_by.fn([{ value: { k: '.value', v: data } }].concat(gargs.map(a => ({ name: a.name, value: a.value }))), ctx) : data;
    if (gargs.length && data.groups) g = Object.assign({}, g, { groups: data.groups.concat(g.groups) });
    const nm = opt.name ? scalarStr(opt.name) : 'n';
    let r = summariseImpl(Object.assign({}, g, { tibble: true }), [{ name: nm, value: { k: 'call', fn: { k: 'id', name: 'n' }, args: [] } }, { name: '.groups', value: { k: 'str', v: 'drop' } }], ctx);
    if (data.groups) r.groups = data.groups.slice();
    if (!data.tibble) r.tibble = false;
    if (opt.sort && truthy(opt.sort)) r = B.arrange.fn([{ value: { k: '.value', v: r } }, { value: { k: 'call', fn: { k: 'id', name: 'desc' }, args: [{ value: { k: 'id', name: nm } }] } }], ctx);
    return r;
  }, { nse: true });
  function distinctDF(df, cols, keepAll) {
    const seen = new Set(); const idx = [];
    for (let i = 0; i < df.nrow; i++) { const k = JSON.stringify(cols.map(c => dfCol(df, c).v[i])); if (!seen.has(k)) { seen.add(k); idx.push(i); } }
    const r = dfRows(df, idx); return keepAll ? r : selectCols(r, cols);
  }
  def('distinct', (raw, ctx) => {
    const { data, rest } = nseArgs(raw, ctx); const ka = rest.find(a => a.name === '.keep_all');
    const sel = rest.filter(a => a.name !== '.keep_all');
    if (!sel.length) return distinctDF(data, data.names, true);
    const { pos } = selectPositions(data, sel, ctx);
    return distinctDF(data, (data.groups || []).filter(g => !pos.map(p => data.names[p]).includes(g)).concat(pos.map(p => data.names[p])), ka && truthy(evalIn(ka.value, ctx.env, ctx.S)));
  }, { nse: true });
  def('pivot_longer', (raw, ctx) => {
    const { data, rest } = nseArgs(raw, ctx);
    const colsArg = rest.find(a => a.name === 'cols' || !a.name); const opt = {};
    rest.filter(a => a.name && a.name !== 'cols').forEach(a => { opt[a.name] = scalarStr(evalIn(a.value, ctx.env, ctx.S)); });
    const { pos } = selectPositions(data, [{ value: colsArg.value }], ctx);
    const idCols = data.names.map((_, i) => i).filter(i => !pos.includes(i));
    const nn = opt.names_to || 'name', vn = opt.values_to || 'value';
    const rowsIdx = [], nameV = [], valP = [];
    for (let r = 0; r < data.nrow; r++) pos.forEach(p => { rowsIdx.push(r); nameV.push(data.names[p]); valP.push({ idx: [valP.length], val: takeVec(data.cols[p], [r]), name: vn }); });
    const cols = idCols.map(i => takeVec(data.cols[i], rowsIdx)).concat([chr(nameV), assembleCol(valP, rowsIdx.length)]);
    const df = mkDF(idCols.map(i => data.names[i]).concat([nn, vn]), cols, { tibble: true }); df.nrow = rowsIdx.length; return df;
  }, { nse: true });
  def('pivot_wider', (raw, ctx) => {
    const { data, rest } = nseArgs(raw, ctx); const opt = {};
    rest.forEach(a => { opt[a.name] = a.value.k === 'id' ? a.value.name : scalarStr(evalIn(a.value, ctx.env, ctx.S)); });
    const nf = opt.names_from || 'name', vf = opt.values_from || 'value';
    const idCols = data.names.filter(n => n !== nf && n !== vf);
    const newNames = Array.from(new Set(asStrs(dfCol(data, nf))));
    const keys = new Map(); const nameCol = asStrs(dfCol(data, nf)); const valCol = dfCol(data, vf);
    for (let r = 0; r < data.nrow; r++) { const k = JSON.stringify(idCols.map(c => dfCol(data, c).v[r])); if (!keys.has(k)) keys.set(k, { first: r, vals: {} }); keys.get(k).vals[nameCol[r]] = r; }
    const groups = Array.from(keys.values());
    const cols = idCols.map(c => takeVec(dfCol(data, c), groups.map(g => g.first))).concat(newNames.map(n => takeVec(valCol, groups.map(g => g.vals[n] === undefined ? null : g.vals[n]))));
    const df = mkDF(idCols.concat(newNames), cols, { tibble: true }); df.nrow = groups.length; return df;
  }, { nse: true });
  /* =====================================================================
     9. ggplot2 (object model + SVG renderer)
     ===================================================================== */
  const AES_ALIAS = { color: 'colour', col: 'colour' };
  def('aes', (raw) => {
    const map = {}; const pos = ['x', 'y'];
    raw.forEach(a => { const nm = a.name ? (AES_ALIAS[a.name] || a.name) : pos.shift(); if (nm && a.value) map[nm] = a.value; });
    return { t: 'gglayer', kind: 'aes', map };
  }, { nse: true });
  def('ggplot', (args, ctx) => {
    const m = argm(args, ['data', 'mapping']);
    let data = m.data, map = m.mapping;
    if (data && data.t === 'gglayer' && data.kind === 'aes') { map = data; data = null; }
    if (data && !isDF(data)) rerr('`data` must be a <data.frame>, or an object coercible by `fortify()`, not ' + rclass(data)[0] + '.');
    ctx.S.flags.libsUsed.add('ggplot2');
    return { t: 'gg', data: data || null, aes: map ? map.map : {}, env: ctx.env, layers: [], labs: {}, facet: null, theme: 'grey', flip: false };
  });
  const GEOMS = ['point', 'jitter', 'line', 'smooth', 'bar', 'col', 'histogram', 'boxplot', 'violin'];
  GEOMS.forEach(g => def('geom_' + g, (args) => {
    const params = {}; let aes = {}; let data = null;
    args.forEach((a, i) => {
      if (a.value && a.value.t === 'gglayer' && a.value.kind === 'aes') aes = a.value.map;
      else if (a.name === 'data' || (!a.name && isDF(a.value))) data = a.value;
      else if (a.name) params[AES_ALIAS[a.name] || a.name] = a.value;
    });
    return { t: 'gglayer', kind: 'layer', geom: g, aes, params, data };
  }));
  def('labs', (args) => { const l = {}; args.forEach(a => { if (a.name) l[AES_ALIAS[a.name] || a.name] = scalarStr(a.value); }); return { t: 'gglayer', kind: 'labs', labs: l }; });
  def('xlab', args => ({ t: 'gglayer', kind: 'labs', labs: { x: scalarStr(args[0].value) } }));
  def('ylab', args => ({ t: 'gglayer', kind: 'labs', labs: { y: scalarStr(args[0].value) } }));
  def('ggtitle', args => ({ t: 'gglayer', kind: 'labs', labs: { title: scalarStr(args[0].value), subtitle: args[1] ? scalarStr(args[1].value) : undefined } }));
  function facetVars(v) {
    if (!v) return [];
    if (v.t === 'formula') { const side = []; const walk = a => { if (!a) return; if (a.k === 'id') side.push(a.name); else if (a.k === 'bin' && a.op === '+') { walk(a.l); walk(a.r); } }; walk(v.rhs); return side; }
    if (v.isVars) return v.v.map(a => a.name);
    if (isVec(v) && v.type === 'character') return v.v.slice();
    return [];
  }
  def('facet_wrap', args => { const m = argm(args, ['facets', 'nrow', 'ncol']); const f = m.facets; let vars = facetVars(f); if (f && f.t === 'formula' && f.lhs) { const l = []; const walk = a => { if (a.k === 'id') l.push(a.name); else if (a.k === 'bin') { walk(a.l); walk(a.r); } }; walk(f.lhs); vars = l.concat(vars); } return { t: 'gglayer', kind: 'facet', facet: { type: 'wrap', vars, ncol: m.ncol ? scalarNum(m.ncol) : null, nrow: m.nrow ? scalarNum(m.nrow) : null } }; });
  def('facet_grid', args => {
    const m = argm(args, ['rows', 'cols']); let rows = [], cols = [];
    if (m.rows && m.rows.t === 'formula') { const f = m.rows; rows = f.lhs && f.lhs.k === 'id' && f.lhs.name !== '.' ? [f.lhs.name] : []; cols = f.rhs && f.rhs.k === 'id' && f.rhs.name !== '.' ? [f.rhs.name] : []; }
    else { rows = facetVars(m.rows); cols = facetVars(m.cols); }
    return { t: 'gglayer', kind: 'facet', facet: { type: 'grid', rows, cols } };
  });
  ['minimal', 'bw', 'classic', 'gray', 'grey', 'light', 'dark', 'void', 'linedraw'].forEach(t => def('theme_' + t, () => ({ t: 'gglayer', kind: 'theme', theme: t === 'gray' ? 'grey' : t })));
  def('theme', () => ({ t: 'gglayer', kind: 'noop' }));
  def('coord_flip', () => ({ t: 'gglayer', kind: 'flip' }));
  ['scale_colour_brewer', 'scale_color_brewer', 'scale_fill_brewer', 'scale_colour_viridis_d', 'scale_color_viridis_d', 'scale_fill_viridis_d', 'scale_x_continuous', 'scale_y_continuous', 'scale_x_log10', 'scale_y_log10', 'guides', 'element_text', 'element_blank'].forEach(n => def(n, () => ({ t: 'gglayer', kind: 'noop' })));
  function ggAdd(gg, c) {
    const g = Object.assign({}, gg, { layers: gg.layers.slice(), labs: Object.assign({}, gg.labs) });
    if (!c || c.t !== 'gglayer') rerr("Can't add `" + formatValue(c).slice(0, 30) + '` to a <ggplot> object.');
    if (c.kind === 'layer') g.layers.push(c);
    else if (c.kind === 'labs') Object.keys(c.labs).forEach(k => { if (c.labs[k] !== undefined) g.labs[k] = c.labs[k]; });
    else if (c.kind === 'facet') g.facet = c.facet;
    else if (c.kind === 'theme') g.theme = c.theme;
    else if (c.kind === 'aes') g.aes = Object.assign({}, g.aes, c.map);
    else if (c.kind === 'flip') g.flip = true;
    return g;
  }

  /* ---------- render ---------- */
  const isDiscrete = v => v && (v.type === 'character' || !!v.levels || v.type === 'logical');
  function levelsOf(v) { if (v.levels) return v.levels.slice(); const s = asStrs(v); if (v.type === 'character' || v.type === 'logical') return Array.from(new Set(s.filter(x => x !== null))).sort(); return Array.from(new Set(asNums(v).filter(x => x !== null))).sort((a, b) => a - b).map(numStr); }
  function niceTicks(lo, hi, n) {
    if (!(hi > lo)) { hi = lo + 1; lo = lo - 1; }
    const raw = (hi - lo) / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(raw))); const f = raw / mag;
    const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag; const out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(+v.toPrecision(12));
    return out;
  }
  function palette(n) { if (n <= 6) return Array.from({ length: n }, (_, i) => SG.color(i + 1)); return Array.from({ length: n }, (_, i) => 'hsl(' + Math.round(15 + 360 * i / n) % 360 + ',62%,52%)'); }
  function gradient(t) { const a = [59, 76, 192], b = [180, 4, 38], m = [170, 170, 170]; const lerp = (p, q, u) => p.map((x, i) => Math.round(x + (q[i] - x) * u)); const c = t < 0.5 ? lerp(a, m, t * 2) : lerp(m, b, (t - 0.5) * 2); return 'rgb(' + c.join(',') + ')'; }
  function lmFit(xs, ys) {
    const n = xs.length; const mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
    let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
    const b = sxx ? sxy / sxx : 0, a = my - b * mx; let rss = 0; for (let i = 0; i < n; i++) rss += (ys[i] - a - b * xs[i]) ** 2;
    const s = Math.sqrt(rss / Math.max(1, n - 2)); return { a, b, se: x => s * Math.sqrt(1 / n + (x - mx) ** 2 / (sxx || 1)), n };
  }
  function boxStats(v) {
    const s = v.slice().sort((a, b) => a - b); const q1 = quantile(s, 0.25), q2 = quantile(s, 0.5), q3 = quantile(s, 0.75), iqr = q3 - q1;
    const inn = s.filter(x => x >= q1 - 1.5 * iqr && x <= q3 + 1.5 * iqr);
    return { q1, q2, q3, lo: inn[0], hi: inn[inn.length - 1], out: s.filter(x => x < q1 - 1.5 * iqr || x > q3 + 1.5 * iqr) };
  }
  /** Build an SVG for a gg object. Returns {svg, messages} */
  function renderGG(gg, W, H, S) {
    const msgs = [];
    if (!gg.layers.length) msgs.push('(empty plot: add a layer such as + geom_point())');
    const E = gg.env;
    // evaluate aesthetics per layer
    const layers = gg.layers.map(L => {
      const data = L.data || gg.data; if (!data) rerr('`data` must be supplied to ggplot() or the layer');
      const map = Object.assign({}, gg.aes, L.aes); const env = maskEnv(data, null, E); const v = {};
      Object.keys(map).forEach(k => { const r = withMaskErrors(data, () => evalIn(map[k], env, S)); v[k] = isVec(r) && r.v.length === 1 && data.nrow > 1 ? vecLike(r, Array(data.nrow).fill(r.v[0])) : r; });
      return { L, data, map, v, n: data.nrow };
    });
    const first = layers[0];
    const fvars = gg.facet ? (gg.facet.type === 'wrap' ? gg.facet.vars : gg.facet.rows.concat(gg.facet.cols)) : [];
    fvars.forEach(f => { if (gg.data && !gg.data.names.includes(f)) rerr("At least one layer must contain all faceting variables: `" + f + '`.'); });
    // panels
    const keyOf = (data, i) => fvars.map(f => asStrs(takeVec(dfCol(data, f), [i]))[0]).join(' / ');
    let panels;
    if (!fvars.length) panels = [{ key: '', label: '', r: 0, c: 0 }];
    else if (gg.facet.type === 'wrap') {
      const keys = []; const lvAll = fvars.map(f => levelsOf(dfCol(gg.data, f)));
      const combos = lvAll.reduce((acc, lv) => acc.flatMap(a => lv.map(l => a.concat([l]))), [[]]).map(c => c.join(' / '));
      const present = new Set(); for (let i = 0; i < gg.data.nrow; i++) present.add(keyOf(gg.data, i));
      combos.forEach(c => { if (present.has(c)) keys.push(c); });
      const n = keys.length; const nc = gg.facet.ncol || (gg.facet.nrow ? Math.ceil(n / gg.facet.nrow) : Math.ceil(Math.sqrt(n * (W < 520 ? 0.6 : 1.3))));
      const ncol = Math.max(1, Math.min(n, nc));
      panels = keys.map((k, i) => ({ key: k, label: k, r: Math.floor(i / ncol), c: i % ncol }));
    } else {
      const rl = gg.facet.rows.length ? levelsOf(dfCol(gg.data, gg.facet.rows[0])) : [''], cl = gg.facet.cols.length ? levelsOf(dfCol(gg.data, gg.facet.cols[0])) : [''];
      panels = []; rl.forEach((r, i) => cl.forEach((c, j) => panels.push({ key: [r, c].filter((x, k) => (k === 0 ? gg.facet.rows.length : gg.facet.cols.length)).join(' / '), label: c, rlabel: r, r: i, c: j })));
    }
    // scales
    const xDisc = layers.some(l => l.v.x && (isDiscrete(l.v.x) || ['bar', 'col', 'boxplot', 'violin'].includes(l.L.geom) && l.v.x.type !== 'double'));
    const xLv = xDisc ? Array.from(new Set(layers.flatMap(l => l.v.x ? levelsOf(l.v.x) : []))) : null;
    if (xDisc && layers.every(l => !l.v.x || !isDiscrete(l.v.x))) xLv.sort((a, b) => +a - +b);
    const colAes = layers.map(l => l.v.colour || l.v.fill).find(Boolean);
    const colName = (() => { for (const l of layers) { if (l.map.colour) return { k: 'colour', ast: l.map.colour }; if (l.map.fill) return { k: 'fill', ast: l.map.fill }; } return null; })();
    const colDisc = colAes && isDiscrete(colAes) || (colAes && colAes.type === 'integer' && levelsOf(colAes).length <= 8 && false);
    const cLv = colAes && colDisc ? Array.from(new Set(layers.flatMap(l => (l.v.colour || l.v.fill) ? levelsOf(l.v.colour || l.v.fill) : []))) : null;
    const pal = cLv ? palette(cLv.length) : null;
    let cRange = null; if (colAes && !colDisc) { const a = asNums(colAes).filter(v => v !== null); cRange = [Math.min(...a), Math.max(...a)]; }
    const colorOf = (vec, i) => { if (!vec) return null; if (cLv) return pal[cLv.indexOf(asStrs(takeVec(vec, [i]))[0])] || 'var(--muted)'; const x = asNums(takeVec(vec, [i]))[0]; return x === null ? 'var(--muted)' : gradient((x - cRange[0]) / ((cRange[1] - cRange[0]) || 1)); };
    const constCol = (L, k) => L.params[k] ? scalarStr(L.params[k]) : null;
    const rnd = SG.rng(42);
    // geometry in data space: prims per panel
    const prims = panels.map(() => []); let xr = [Infinity, -Infinity], yr = [Infinity, -Infinity]; let yZero = false; let yLabDefault = null;
    const ext = (r, v) => { if (v === null || !Number.isFinite(v)) return; r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); };
    const xPos = (l, i) => xDisc ? xLv.indexOf(asStrs(takeVec(l.v.x, [i]))[0]) + 1 : asNums(takeVec(l.v.x, [i]))[0];
    const pIndex = (l, i) => !fvars.length ? 0 : panels.findIndex(p => p.key === keyOf(l.data, i));
    layers.forEach(l => {
      const g = l.L.geom, P = l.L.params; const need = (k) => { if (!l.v[k]) rerr('geom_' + g + '() requires the following missing aesthetics: ' + k); };
      const byPanel = panels.map(() => []); for (let i = 0; i < l.n; i++) { const p = pIndex(l, i); if (p >= 0) byPanel[p].push(i); }
      const fixedCol = constCol(l.L, 'colour'), fixedFill = constCol(l.L, 'fill'); const alpha = P.alpha ? scalarNum(P.alpha) : 1;
      byPanel.forEach((idx, p) => {
        const out = prims[p];
        if (g === 'point' || g === 'jitter') {
          need('x'); need('y');
          const jw = g === 'jitter' ? (P.width ? scalarNum(P.width) : 0.4) : 0, jh = g === 'jitter' ? (P.height ? scalarNum(P.height) : 0.4) : 0;
          idx.forEach(i => { let x = xPos(l, i), y = asNums(takeVec(l.v.y, [i]))[0]; if (x === null || y === null) return; if (jw) x += (rnd() * 2 - 1) * jw * (xDisc ? 1 : 1); if (jh) y += (rnd() * 2 - 1) * jh; ext(xr, x); ext(yr, y); out.push({ t: 'pt', x, y, col: fixedCol || colorOf(l.v.colour, i) || 'var(--ink)', a: alpha, sz: P.size ? scalarNum(P.size) : 1.5 }); });
        } else if (g === 'line') {
          need('x'); need('y'); const groups = new Map();
          idx.forEach(i => { const k = l.v.colour ? asStrs(takeVec(l.v.colour, [i]))[0] : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
          groups.forEach(ids => { const pts = ids.map(i => [xPos(l, i), asNums(takeVec(l.v.y, [i]))[0]]).filter(q => q[0] !== null && q[1] !== null).sort((a, b) => a[0] - b[0]); pts.forEach(q => { ext(xr, q[0]); ext(yr, q[1]); }); out.push({ t: 'line', pts, col: fixedCol || colorOf(l.v.colour, ids[0]) || 'var(--ink)' }); });
        } else if (g === 'smooth') {
          need('x'); need('y'); const method = P.method ? scalarStr(P.method) : null; const se = P.se ? truthy(P.se) : true;
          if (!method && p === 0) msgs.push("`geom_smooth()` using method = 'loess' and formula = 'y ~ x' — this practice console draws a straight lm() line instead; use method = \"lm\" to match.");
          else if (method === 'lm' && p === 0) msgs.push("`geom_smooth()` using formula = 'y ~ x'");
          const groups = new Map();
          idx.forEach(i => { const k = l.v.colour ? asStrs(takeVec(l.v.colour, [i]))[0] : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
          groups.forEach(ids => {
            const xs = [], ys = []; ids.forEach(i => { const x = xPos(l, i), y = asNums(takeVec(l.v.y, [i]))[0]; if (x !== null && y !== null) { xs.push(x); ys.push(y); } });
            if (xs.length < 2) return; const f = lmFit(xs, ys); const x0 = Math.min(...xs), x1 = Math.max(...xs); const pts = [], band = [];
            for (let k = 0; k <= 40; k++) { const x = x0 + (x1 - x0) * k / 40, y = f.a + f.b * x; pts.push([x, y]); const e = 1.96 * f.se(x); band.push([x, y - e, y + e]); ext(xr, x); ext(yr, y); if (se) { ext(yr, y - e); ext(yr, y + e); } }
            out.push({ t: 'smooth', pts, band: se ? band : null, col: fixedCol || colorOf(l.v.colour, ids[0]) || 'var(--accent)' });
          });
        } else if (g === 'bar' || g === 'col') {
          need('x'); if (g === 'col') need('y'); yZero = true; if (g === 'bar') yLabDefault = 'count';
          const fillV = l.v.fill || null; const fl = fillV ? levelsOf(fillV) : [''];
          const pos = P.position ? scalarStr(P.position) : 'stack';
          const tab = new Map();
          idx.forEach(i => { const x = xPos(l, i); if (x === null) return; const f = fillV ? asStrs(takeVec(fillV, [i]))[0] : ''; const k = x + '|' + f; const add = g === 'col' ? (asNums(takeVec(l.v.y, [i]))[0] || 0) : 1; tab.set(k, (tab.get(k) || 0) + add); });
          const xsU = Array.from(new Set(Array.from(tab.keys()).map(k => +k.split('|')[0]))).sort((a, b) => a - b);
          const width = P.width ? scalarNum(P.width) : xDisc ? 0.9 : (xsU.length > 1 ? Math.min(...xsU.slice(1).map((x, i) => x - xsU[i])) * 0.9 : 0.9);
          xsU.forEach(x => {
            const tot = fl.reduce((s, f) => s + (tab.get(x + '|' + f) || 0), 0); let acc = 0;
            fl.forEach((f, j) => {
              const c = tab.get(x + '|' + f) || 0; if (!c) return;
              const col = fixedFill || (fillV ? pal[cLv.indexOf(f)] : 'var(--muted)');
              if (pos === 'dodge') { const w = width / fl.length; out.push({ t: 'rect', x0: x - width / 2 + j * w, x1: x - width / 2 + (j + 1) * w, y0: 0, y1: c, col }); ext(yr, c); }
              else if (pos === 'fill') { out.push({ t: 'rect', x0: x - width / 2, x1: x + width / 2, y0: acc / tot, y1: (acc + c) / tot, col }); acc += c; ext(yr, 1); }
              else { out.push({ t: 'rect', x0: x - width / 2, x1: x + width / 2, y0: acc, y1: acc + c, col }); acc += c; ext(yr, acc); }
            });
            ext(xr, x - width / 2); ext(xr, x + width / 2);
          });
          if (pos === 'fill' && g === 'bar') yLabDefault = 'count';
        } else if (g === 'histogram') {
          need('x'); yZero = true; yLabDefault = 'count';
          const all = asNums(l.v.x).filter(v => v !== null); const lo = Math.min(...all), hi = Math.max(...all);
          let bw = P.binwidth ? scalarNum(P.binwidth) : null; const bins = P.bins ? scalarNum(P.bins) : 30;
          if (!bw) { bw = (hi - lo) / (bins - 1 || 1) || 1; if (p === 0 && !P.bins) msgs.push('`stat_bin()` using `bins = 30`. Pick better value with `binwidth`.'); }
          const start = lo - bw / 2; const nb = Math.max(1, Math.ceil((hi - start) / bw + 1e-9));
          const fillV = l.v.fill || null; const fl = fillV ? levelsOf(fillV) : [''];
          const counts = fl.map(() => new Array(nb).fill(0));
          idx.forEach(i => { const x = asNums(takeVec(l.v.x, [i]))[0]; if (x === null) return; const b = Math.min(nb - 1, Math.floor((x - start) / bw)); const f = fillV ? fl.indexOf(asStrs(takeVec(fillV, [i]))[0]) : 0; counts[f][b]++; });
          for (let b = 0; b < nb; b++) { let acc = 0; fl.forEach((f, j) => { const c = counts[j][b]; if (c) out.push({ t: 'rect', x0: start + b * bw, x1: start + (b + 1) * bw, y0: acc, y1: acc + c, col: fixedFill || (fillV ? pal[cLv.indexOf(f)] : 'var(--muted)'), stroke: true }); acc += c; }); ext(yr, acc); }
          ext(xr, start); ext(xr, start + nb * bw);
        } else if (g === 'boxplot' || g === 'violin') {
          need('x'); need('y');
          const groups = new Map(); idx.forEach(i => { const x = xPos(l, i); const y = asNums(takeVec(l.v.y, [i]))[0]; if (x === null || y === null) return; if (!groups.has(x)) groups.set(x, { ys: [], i }); groups.get(x).ys.push(y); });
          groups.forEach((gr, x) => {
            const col = fixedFill || (l.v.fill ? colorOf(l.v.fill, gr.i) : l.v.colour ? colorOf(l.v.colour, gr.i) : null);
            gr.ys.forEach(y => ext(yr, y)); ext(xr, x - 0.5); ext(xr, x + 0.5);
            if (g === 'boxplot') out.push(Object.assign({ t: 'box', x, w: 0.75, col }, boxStats(gr.ys)));
            else {
              const s = gr.ys.slice().sort((a, b) => a - b); const n = s.length; const sd = Math.sqrt(variance(s) || 0); const iqr = quantile(s, 0.75) - quantile(s, 0.25);
              const bwk = 0.9 * Math.min(sd, iqr / 1.34 || sd) * Math.pow(n, -0.2) || 1; const lo = s[0] - 0, hi = s[n - 1]; const dens = [];
              for (let k = 0; k <= 40; k++) { const y = lo + (hi - lo) * k / 40; let d = 0; s.forEach(v => { d += Math.exp(-0.5 * ((y - v) / bwk) ** 2); }); dens.push([y, d / (n * bwk * Math.sqrt(2 * Math.PI))]); }
              const mx = Math.max(...dens.map(q => q[1])) || 1; out.push({ t: 'violin', x, dens: dens.map(q => [q[0], q[1] / mx * 0.45]), col });
            }
          });
        }
      });
    });
    if (!Number.isFinite(xr[0])) xr = [0, 1]; if (!Number.isFinite(yr[0])) yr = [0, 1];
    if (yZero) { yr[0] = Math.min(0, yr[0]); }
    if (xDisc) xr = [0.4, xLv.length + 0.6];
    const padR = (r, z) => { const d = (r[1] - r[0]) || 1; return [z && r[0] === 0 ? 0 : r[0] - d * 0.05, r[1] + d * 0.05]; };
    const xd = xDisc ? xr : padR(xr), yd = padR(yr, yZero);
    // layout
    const small = W < 520; const legend = !!colAes; const legW = legend && !small ? 110 : 0; const legH = legend && small ? 22 * Math.ceil((cLv ? cLv.length : 2) / 3) + 18 : 0;
    const title = gg.labs.title, sub = gg.labs.subtitle;
    const top = 8 + (title ? 20 : 0) + (sub ? 16 : 0), bottom = 40 + legH + (gg.labs.caption ? 14 : 0), left = small ? 40 : 50, right = 10 + legW;
    const nr = Math.max(...panels.map(p => p.r)) + 1, nc = Math.max(...panels.map(p => p.c)) + 1;
    const strip = fvars.length ? 18 : 0, rstrip = gg.facet && gg.facet.type === 'grid' && gg.facet.rows.length ? 18 : 0, gap = 6;
    const pw = (W - left - right - rstrip - gap * (nc - 1)) / nc, ph = (H - top - bottom - gap * (nr - 1)) / nr - strip;
    const svgEl = SG.svg('svg', { class: 'rlab-plot', viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': 'ggplot output' });
    const A = (tag, at, ...k) => { const e = SG.svg(tag, at, ...k); return e; };
    svgEl.appendChild(A('rect', { x: 0, y: 0, width: W, height: H, fill: 'var(--rl-plotbg)' }));
    if (title) svgEl.appendChild(A('text', { x: left, y: 22, 'font-size': 14, 'font-weight': 600, fill: 'var(--ink)' }, title));
    if (sub) svgEl.appendChild(A('text', { x: left, y: title ? 38 : 22, 'font-size': 12, fill: 'var(--muted)' }, sub));
    const xt = xDisc ? xLv.map((l, i) => ({ v: i + 1, s: l })) : niceTicks(xd[0], xd[1], small ? 3 : 5).filter(v => v >= xd[0] && v <= xd[1]).map(v => ({ v, s: numStr(v) }));
    const yt = niceTicks(yd[0], yd[1], 5).filter(v => v >= yd[0] && v <= yd[1]).map(v => ({ v, s: numStr(v) }));
    const th = gg.theme; const panelFill = th === 'grey' || th === 'dark' ? 'var(--rl-panel)' : 'none'; const gridCol = th === 'grey' ? 'var(--rl-gridline)' : 'var(--grid)';
    panels.forEach((P, pi) => {
      const ox = left + P.c * (pw + gap), oy = top + P.r * (ph + strip + gap) + strip;
      const sx = SG.scale(xd, [ox, ox + pw]), sy = SG.scale(yd, [oy + ph, oy]);
      const gEl = A('g', {});
      gEl.appendChild(A('rect', { x: ox, y: oy, width: pw, height: ph, fill: panelFill, stroke: th === 'bw' || th === 'linedraw' || th === 'light' ? 'var(--grid)' : 'none' }));
      if (strip) { gEl.appendChild(A('rect', { x: ox, y: oy - strip, width: pw, height: strip - 1, fill: 'var(--rl-strip)' })); gEl.appendChild(A('text', { x: ox + pw / 2, y: oy - 5, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--ink)' }, P.label)); }
      if (rstrip && P.c === nc - 1) { const rx = ox + pw + 2; gEl.appendChild(A('rect', { x: rx, y: oy, width: rstrip - 2, height: ph, fill: 'var(--rl-strip)' })); gEl.appendChild(A('text', { x: rx + 12, y: oy + ph / 2, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--ink)', transform: 'rotate(90 ' + (rx + 8) + ' ' + (oy + ph / 2) + ')' }, P.rlabel)); }
      if (th !== 'classic' && th !== 'void') {
        yt.forEach(t => gEl.appendChild(A('line', { x1: ox, x2: ox + pw, y1: sy(t.v), y2: sy(t.v), stroke: gridCol, 'stroke-width': 1 })));
        xt.forEach(t => gEl.appendChild(A('line', { y1: oy, y2: oy + ph, x1: sx(t.v), x2: sx(t.v), stroke: gridCol, 'stroke-width': 1 })));
      }
      if (th === 'classic') { gEl.appendChild(A('line', { x1: ox, x2: ox + pw, y1: oy + ph, y2: oy + ph, stroke: 'var(--ink)' })); gEl.appendChild(A('line', { x1: ox, x2: ox, y1: oy, y2: oy + ph, stroke: 'var(--ink)' })); }
      const clipId = 'rlc' + Math.floor(Math.random() * 1e9); const clip = A('clipPath', { id: clipId }, A('rect', { x: ox, y: oy, width: pw, height: ph })); gEl.appendChild(clip);
      const dataG = A('g', { 'clip-path': 'url(#' + clipId + ')' });
      prims[pi].forEach(q => {
        if (q.t === 'pt') dataG.appendChild(A('circle', { cx: sx(q.x), cy: sy(q.y), r: small ? 2.2 : 1.4 + q.sz, fill: q.col, 'fill-opacity': q.a, stroke: 'none' }));
        else if (q.t === 'line') dataG.appendChild(A('polyline', { points: q.pts.map(z => sx(z[0]) + ',' + sy(z[1])).join(' '), fill: 'none', stroke: q.col, 'stroke-width': 1.6 }));
        else if (q.t === 'smooth') { if (q.band) dataG.appendChild(A('polygon', { points: q.band.map(z => sx(z[0]) + ',' + sy(z[2])).concat(q.band.slice().reverse().map(z => sx(z[0]) + ',' + sy(z[1]))).join(' '), fill: 'var(--muted)', 'fill-opacity': 0.25 })); dataG.appendChild(A('polyline', { points: q.pts.map(z => sx(z[0]) + ',' + sy(z[1])).join(' '), fill: 'none', stroke: q.col, 'stroke-width': 2 })); }
        else if (q.t === 'rect') dataG.appendChild(A('rect', { x: Math.min(sx(q.x0), sx(q.x1)), y: sy(q.y1), width: Math.abs(sx(q.x1) - sx(q.x0)), height: Math.max(0, sy(q.y0) - sy(q.y1)), fill: q.col, stroke: q.stroke ? 'var(--rl-plotbg)' : 'none', 'stroke-width': 0.5 }));
        else if (q.t === 'box') {
          const x0 = sx(q.x - q.w / 2), x1 = sx(q.x + q.w / 2), xm = sx(q.x); const stroke = 'var(--ink)';
          dataG.appendChild(A('line', { x1: xm, x2: xm, y1: sy(q.hi), y2: sy(q.q3), stroke })); dataG.appendChild(A('line', { x1: xm, x2: xm, y1: sy(q.q1), y2: sy(q.lo), stroke }));
          dataG.appendChild(A('rect', { x: x0, y: sy(q.q3), width: x1 - x0, height: Math.max(0.5, sy(q.q1) - sy(q.q3)), fill: q.col || 'var(--rl-plotbg)', stroke, 'fill-opacity': q.col ? 0.85 : 1 }));
          dataG.appendChild(A('line', { x1: x0, x2: x1, y1: sy(q.q2), y2: sy(q.q2), stroke, 'stroke-width': 2 }));
          q.out.forEach(o => dataG.appendChild(A('circle', { cx: xm, cy: sy(o), r: 2, fill: 'var(--ink)' })));
        } else if (q.t === 'violin') {
          const pts = q.dens.map(z => sx(q.x + z[1]) + ',' + sy(z[0])).concat(q.dens.slice().reverse().map(z => sx(q.x - z[1]) + ',' + sy(z[0])));
          dataG.appendChild(A('polygon', { points: pts.join(' '), fill: q.col || 'var(--rl-plotbg)', stroke: 'var(--ink)', 'fill-opacity': 0.85 }));
        }
      });
      gEl.appendChild(dataG);
      if (P.r === nr - 1 || !panels.some(o => o.r === P.r + 1 && o.c === P.c)) {
        const every = xDisc ? Math.max(1, Math.ceil(xt.length * (small ? 46 : 60) / pw)) : 1;
        xt.forEach((t, k) => { if (k % every) return; gEl.appendChild(A('text', { x: sx(t.v), y: oy + ph + 14, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, t.s.length > 10 && xDisc ? t.s.slice(0, 9) + '…' : t.s)); });
      }
      if (P.c === 0) yt.forEach(t => gEl.appendChild(A('text', { x: ox - 4, y: sy(t.v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' }, t.s)));
      svgEl.appendChild(gEl);
    });
    const xl = gg.labs.x !== undefined ? gg.labs.x : first && first.map.x ? deparse(first.map.x) : '';
    const yl = gg.labs.y !== undefined ? gg.labs.y : (first && first.map.y && !['bar', 'histogram'].includes(first.L.geom) ? deparse(first.map.y) : yLabDefault || (first && first.map.y ? deparse(first.map.y) : ''));
    svgEl.appendChild(A('text', { x: left + (W - left - right) / 2, y: H - 8 - legH - (gg.labs.caption ? 14 : 0), 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, xl));
    svgEl.appendChild(A('text', { x: 12, y: top + (H - top - bottom) / 2, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)', transform: 'rotate(-90 12 ' + (top + (H - top - bottom) / 2) + ')' }, yl));
    if (gg.labs.caption) svgEl.appendChild(A('text', { x: W - right, y: H - 4 - legH, 'text-anchor': 'end', 'font-size': 10, fill: 'var(--muted)' }, gg.labs.caption));
    if (legend) {
      const lt = gg.labs[colName.k] !== undefined ? gg.labs[colName.k] : deparse(colName.ast);
      const items = cLv ? cLv.map((l, i) => ({ s: l, c: pal[i] })) : [0, 0.5, 1].map(t => ({ s: SG.fmt(cRange[0] + t * (cRange[1] - cRange[0]), 1), c: gradient(t) }));
      if (!small) { const lx = W - legW + 8; let ly = top + 10; svgEl.appendChild(A('text', { x: lx, y: ly, 'font-size': 12, fill: 'var(--ink)' }, lt)); items.forEach(it => { ly += 17; svgEl.appendChild(A('rect', { x: lx, y: ly - 10, width: 11, height: 11, fill: it.c })); svgEl.appendChild(A('text', { x: lx + 16, y: ly, 'font-size': 11, fill: 'var(--ink)' }, it.s.length > 13 ? it.s.slice(0, 12) + '…' : it.s)); }); }
      else { let ly = H - legH + 4; svgEl.appendChild(A('text', { x: 8, y: ly + 8, 'font-size': 11, fill: 'var(--ink)' }, lt)); const cw = (W - 16) / 3; items.forEach((it, i) => { const lx = 8 + (i % 3) * cw, yy = ly + 24 + Math.floor(i / 3) * 18; svgEl.appendChild(A('rect', { x: lx, y: yy - 10, width: 10, height: 10, fill: it.c })); svgEl.appendChild(A('text', { x: lx + 14, y: yy, 'font-size': 11, fill: 'var(--ink)' }, it.s.slice(0, 12))); }); }
    }
    return { svg: svgEl, messages: msgs };
  }
  /* =====================================================================
     10. Datasets, help, session
     ===================================================================== */
  function parseData(csv, spec) {
    const rows = csv.split('|').map(r => r.split(';'));
    return spec.map((s, j) => {
      const raw = rows.map(r => r[j]);
      if (s === 'chr') return chr(raw);
      if (s === 'int') return int(raw.map(Number));
      return dbl(raw.map(Number));
    });
  }
  const MPG_NAMES = ['manufacturer', 'model', 'displ', 'year', 'cyl', 'trans', 'drv', 'cty', 'hwy', 'fl', 'class'];
  const MPG_DF = (() => { const cols = parseData(MPG_CSV, ['chr', 'chr', 'dbl', 'int', 'int', 'chr', 'chr', 'int', 'int', 'chr', 'chr']); const d = mkDF(MPG_NAMES, cols, { tibble: true }); return d; })();
  const MTCARS_DF = (() => {
    const cols = parseData(MTCARS_CSV, ['chr', 'dbl', 'dbl', 'dbl', 'dbl', 'dbl', 'dbl', 'dbl', 'dbl', 'dbl', 'dbl', 'dbl']);
    const d = mkDF(['mpg', 'cyl', 'disp', 'hp', 'drat', 'wt', 'qsec', 'vs', 'am', 'gear', 'carb'], cols.slice(1), { tibble: false }); d.rownames = cols[0].v.slice(); return d;
  })();
  const HELP = {
    mpg: '<h4>mpg {ggplot2} — Fuel economy data from 1999 to 2008 for 38 popular models of cars</h4><p>This dataset contains a subset of the fuel economy data that the EPA makes available on <code>fueleconomy.gov</code>. It contains only models which had a new release every year between 1999 and 2008 — a proxy for the popularity of the car.</p><p><b>Usage</b>: <code>mpg</code> — a data frame (tibble) with 234 rows and 11 variables:</p><dl>' +
      [['manufacturer', 'manufacturer name'], ['model', 'model name'], ['displ', 'engine displacement, in litres'], ['year', 'year of manufacture'], ['cyl', 'number of cylinders'], ['trans', 'type of transmission'], ['drv', 'the type of drive train, where f = front-wheel drive, r = rear wheel drive, 4 = 4wd'], ['cty', 'city miles per gallon'], ['hwy', 'highway miles per gallon'], ['fl', 'fuel type'], ['class', '"type" of car']].map(p => '<dt><code>' + p[0] + '</code></dt><dd>' + p[1] + '</dd>').join('') + '</dl>',
    mtcars: '<h4>mtcars {datasets} — Motor Trend Car Road Tests</h4><p>The data was extracted from the 1974 <em>Motor Trend</em> US magazine, and comprises fuel consumption and 10 aspects of automobile design and performance for 32 automobiles (1973–74 models).</p><p>A data frame with 32 observations on 11 numeric variables (car names are row names):</p><dl>' +
      [['mpg', 'Miles/(US) gallon'], ['cyl', 'Number of cylinders'], ['disp', 'Displacement (cu.in.)'], ['hp', 'Gross horsepower'], ['drat', 'Rear axle ratio'], ['wt', 'Weight (1000 lbs)'], ['qsec', '1/4 mile time'], ['vs', 'Engine (0 = V-shaped, 1 = straight)'], ['am', 'Transmission (0 = automatic, 1 = manual)'], ['gear', 'Number of forward gears'], ['carb', 'Number of carburetors']].map(p => '<dt><code>' + p[0] + '</code></dt><dd>' + p[1] + '</dd>').join('') + '</dl>',
    filter: '<h4>filter {dplyr} — Keep rows that match a condition</h4><p><code>filter(.data, ...)</code>: keeps rows where all conditions are TRUE. Several conditions separated by commas are combined with &amp;. Use <code>==</code> (not <code>=</code>) to compare.</p>',
    select: '<h4>select {dplyr} — Keep or drop columns</h4><p><code>select(.data, ...)</code>: names, <code>a:b</code> ranges, <code>-col</code> to drop, helpers <code>starts_with()</code>, <code>ends_with()</code>, <code>contains()</code>, <code>everything()</code>; <code>new = old</code> renames.</p>',
    mutate: '<h4>mutate {dplyr} — Create, modify, and delete columns</h4><p><code>mutate(.data, name = expression, ...)</code>: later arguments can use columns created by earlier ones. Works per group after <code>group_by()</code>.</p>',
    arrange: '<h4>arrange {dplyr} — Order rows by column values</h4><p>Ascending by default; wrap a column in <code>desc()</code> for descending. NA always goes last.</p>',
    summarise: '<h4>summarise {dplyr} — Summarise each group down to one row</h4><p>Helpers: <code>n()</code>, <code>n_distinct()</code>, <code>mean()</code>, <code>median()</code>, <code>sd()</code>, <code>IQR()</code>, <code>min()</code>, <code>max()</code>, <code>first()</code>, <code>last()</code>.</p>',
    group_by: '<h4>group_by {dplyr} — Group by one or more variables</h4><p>Does not change the data, only tags rows with their group; subsequent verbs work per group. Use <code>ungroup()</code> afterwards.</p>',
    ggplot: '<h4>ggplot {ggplot2} — Create a new ggplot</h4><p><code>ggplot(data, aes(x =, y =, colour =, fill =)) + geom_*() + labs() + facet_wrap(~var) + theme_*()</code></p>',
    slice_head: '<h4>slice_head {dplyr}</h4><p><code>slice_head(.data, n = 5)</code> keeps the first n rows (per group). Also <code>slice_tail()</code>, <code>slice_max(order_by, n =)</code>, <code>slice_min()</code>. <b>n must be named.</b></p>'
  };
  HELP.summarize = HELP.summarise;

  function evalTop(ast, env, S) { S._invis = false; return evalNode(ast, env, S); }
  function makeSession(hooks) {
    hooks = hooks || {};
    const base = new Env(null);
    base.set('mpg', MPG_DF); base.set('mtcars', MTCARS_DF); base.set('pi', dbl([Math.PI]));
    base.set('LETTERS', chr('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''))); base.set('letters', chr('abcdefghijklmnopqrstuvwxyz'.split('')));
    base.set('month.name', chr(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']));
    const global = new Env(base);
    const S = {
      global, base, flags: { libs: new Set(), libsUsed: new Set(), help: new Set(), viewed: new Set(), plotted: 0 },
      rand: SG.rng(12345), _invis: false, lastPlot: null,
      width: () => (hooks.width ? hooks.width() : 80),
      write(text, cls, raw) { if (hooks.onOutput) hooks.onOutput(raw ? text : text, cls || 'out', !!raw); },
      invisible(v) { S._invis = true; return v; },
      printValue(v) {
        if (v && v.t === 'gg') { S.flags.plotted++; S.lastPlot = v; if (hooks.onPlot) hooks.onPlot(v); else { try { const r = renderGG(v, 600, 400, S); r.messages.forEach(m => S.write(m, 'msg')); } catch (e) { if (e instanceof RError) S.write(fmtErr(e), 'err'); else throw e; } } return; }
        if (isDF(v) && v.names.includes('manufacturer')) S.flags.lookedMpg = true;
        S.write(formatValue(v, S.width()));
      },
      help(nm) { S.flags.help.add(nm); const html = HELP[nm] || (B[nm] ? '<h4>' + SG.esc(nm) + '</h4><p>Built into this practice console. Full documentation: run <code>?' + SG.esc(nm) + '</code> in real RStudio.</p>' : null); if (!html) { S.write('No documentation for ‘' + nm + '’ in this practice console.', 'msg'); return; } if (hooks.onHelp) hooks.onHelp(nm, html); else S.write('[Help pane] ' + nm, 'msg'); },
      view(x, nm) { if (!isDF(x) && !isVec(x)) rerr('View() needs a data frame or vector'); if (hooks.onView) hooks.onView(isDF(x) ? x : makeDataFrame([{ name: nm, value: x }], true), nm); else S.write('[Viewer] ' + nm, 'msg'); },
      vars() { return Array.from(global.vars.keys()); },
      get(n) { return global.get(n); },
      /** run code; returns {last, error, ran:[stmt texts]} */
      run(code, opt) {
        opt = opt || {};
        CUR_S = S; S_warn = (m) => S.write('Warning message:\n' + m, 'msg');
        let stmts;
        try { stmts = parse(code); }
        catch (e) { if (opt.echo !== false && hooks.onEcho) hooks.onEcho(code); S.write(fmtErr(e), 'err'); return { last: undefined, error: e, ran: [] }; }
        let last; const ran = [];
        for (const st of stmts) {
          if (opt.echo !== false && hooks.onEcho) hooks.onEcho(st.text);
          try {
            const v = evalTop(st, global, S);
            const vis = !S._invis && !(st.k === 'assign');
            if (vis) S.printValue(v);
            last = v; ran.push(st.text);
          } catch (e) {
            if (e instanceof Signal) { S.write(e.kind === 'return' ? 'Error: no function to return from, jumping to top level' : 'Error: no loop for break/next, jumping to top level', 'err'); return { last, error: e, ran }; }
            if (e instanceof RError) { S.write(fmtErr(e), 'err'); return { last, error: e, ran }; }
            if (e instanceof RangeError) { S.write('Error: evaluation nested too deeply: infinite recursion?', 'err'); return { last, error: e, ran }; }
            S.write('Error: internal error in practice console (' + e.message + ')', 'err'); if (typeof console !== 'undefined') console.error(e); return { last, error: e, ran };
          }
        }
        return { last, error: null, ran };
      }
    };
    return S;
  }
  function fmtErr(e) {
    if (e.rcall === 'parse') return 'Error: ' + e.message;
    return e.rcall ? 'Error in ' + e.rcall + ' : ' + (e.message.includes('\n') ? '\n' : '') + e.message : 'Error: ' + e.message;
  }
  /* =====================================================================
     11. UI: RStudio-style frame
     ===================================================================== */
  const CSS = `
.rlab{--rl-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;--rl-border:var(--grid);--rl-pane:var(--bg);--rl-head:color-mix(in srgb,var(--panel) 85%,var(--ink) 7%);--rl-plotbg:var(--bg);--rl-panel:color-mix(in srgb,var(--grid) 60%,transparent);--rl-gridline:var(--bg);--rl-strip:color-mix(in srgb,var(--grid) 85%,var(--ink) 10%);--rl-gutter:color-mix(in srgb,var(--panel) 90%,var(--ink) 4%);
  color:var(--ink);font-size:14px;max-width:100%;min-width:0;border:1px solid var(--rl-border);border-radius:10px;background:var(--panel);padding:8px;box-sizing:border-box}
.rlab *{box-sizing:border-box}
.rlab-top{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin-bottom:6px}
.rlab-top select{max-width:100%;min-width:0;font:inherit;padding:4px 6px;border-radius:6px;border:1px solid var(--rl-border);background:var(--bg);color:var(--ink)}
.rlab-badge{font-size:12px;padding:2px 8px;border-radius:999px;border:1px solid var(--rl-border);color:var(--muted)}
.rlab-badge.ok{color:var(--good);border-color:var(--good)}
.rlab-prompt{background:var(--bg);border:1px solid var(--rl-border);border-left:4px solid var(--accent);border-radius:6px;padding:6px 10px;margin-bottom:6px;font-size:14px;line-height:1.45;overflow-wrap:anywhere}
.rlab-prompt p{margin:4px 0}
.rlab-prompt code,.rlab-fb code{font-family:var(--rl-mono);font-size:.92em}
.rlab-tb{display:flex;flex-wrap:wrap;gap:4px;align-items:center;padding:4px;background:var(--rl-head);border:1px solid var(--rl-border);border-radius:6px 6px 0 0}
.rlab-tb button{font:inherit;font-size:13px;padding:4px 9px;border-radius:5px;border:1px solid var(--rl-border);background:var(--bg);color:var(--ink);cursor:pointer;white-space:nowrap}
.rlab-tb button:hover{border-color:var(--accent)}
.rlab-tb button.pri{background:var(--accent);border-color:var(--accent);color:var(--bg);font-weight:600}
.rlab-tb .rlab-kbd{font-size:11px;color:var(--muted);margin-left:auto;white-space:nowrap}
.rlab-fb{margin:6px 0;padding:6px 10px;border-radius:6px;border:1px solid var(--rl-border);background:var(--bg);font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}
.rlab-fb.ok{border-color:var(--good);box-shadow:inset 4px 0 0 var(--good)}
.rlab-fb.bad{border-color:var(--bad);box-shadow:inset 4px 0 0 var(--bad)}
.rlab-fb ul{margin:4px 0;padding-left:20px}
.rlab-fb .rlab-hint{color:var(--muted);margin-top:4px}
.rlab-fb pre{font-family:var(--rl-mono);font-size:12.5px;background:var(--panel);border:1px solid var(--rl-border);border-radius:4px;padding:6px;overflow:auto;white-space:pre;margin:4px 0}
.rlab-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);grid-template-rows:300px 330px;grid-template-areas:"src env" "con plot";gap:6px;border:1px solid var(--rl-border);border-top:0;border-radius:0 0 6px 6px;padding:6px;background:var(--rl-head)}
.rlab.compact .rlab-grid{grid-template-rows:220px 300px}
.rlab.narrow .rlab-grid{grid-template-columns:minmax(0,1fr);grid-template-rows:240px 240px 300px auto;grid-template-areas:"src" "con" "plot" "env"}
.rlab-pane{display:flex;flex-direction:column;min-width:0;min-height:0;border:1px solid var(--rl-border);border-radius:5px;background:var(--rl-pane);overflow:hidden}
.rlab-ph{display:flex;align-items:center;gap:2px;font-size:12px;padding:0 4px;background:var(--rl-head);border-bottom:1px solid var(--rl-border);min-height:26px;flex:0 0 auto;overflow-x:auto}
.rlab-ph .tab{padding:4px 8px;border:0;background:none;color:var(--muted);font:inherit;font-size:12px;cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap}
.rlab-ph .tab.on{color:var(--ink);border-bottom-color:var(--accent);font-weight:600}
.rlab-ph .sp{flex:1}
.rlab-ph .mini{border:0;background:none;color:var(--muted);cursor:pointer;font:inherit;font-size:12px;padding:2px 6px}
.rlab-pb{flex:1 1 auto;min-height:0;overflow:auto;position:relative}
.rlab-ed{display:flex;height:100%;min-height:0}
.rlab-gut{margin:0;padding:6px 6px 6px 4px;text-align:right;color:var(--muted);background:var(--rl-gutter);font:12.5px/1.5 var(--rl-mono);user-select:none;overflow:hidden;min-width:34px;border-right:1px solid var(--rl-border)}
.rlab-ta{flex:1;min-width:0;margin:0;border:0;outline:none;resize:none;padding:6px 8px;font:12.5px/1.5 var(--rl-mono);color:var(--ink);background:var(--rl-pane);white-space:pre;overflow:auto;tab-size:2}
.rlab-ta:focus{box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--accent) 45%,transparent)}
.rlab-con{display:flex;flex-direction:column;height:100%}
.rlab-out{flex:1;overflow:auto;padding:4px 8px;font:12.5px/1.45 var(--rl-mono);white-space:pre;min-height:0}
.rlab-out .echo{color:var(--accent)}
.rlab-out .err{color:var(--bad)}
.rlab-out .msg{color:var(--muted)}
.rlab-out .rnote{color:var(--muted);font-style:italic;white-space:pre-wrap}
.rlab-in{display:flex;align-items:center;border-top:1px solid var(--rl-border);font:12.5px var(--rl-mono);padding:0 6px}
.rlab-in span{color:var(--accent);padding-right:4px}
.rlab-in input{flex:1;min-width:0;border:0;outline:none;background:transparent;color:var(--ink);font:inherit;padding:5px 0}
.rlab-env{width:100%;border-collapse:collapse;font:12px/1.4 var(--rl-mono)}
.rlab-env td{padding:3px 6px;border-bottom:1px solid var(--rl-border);vertical-align:top}
.rlab-env td:first-child{font-weight:600;white-space:nowrap}
.rlab-env td.v{color:var(--muted);overflow-wrap:anywhere}
.rlab-env tr.grp td{background:var(--rl-head);color:var(--muted);font-weight:600;font-family:inherit}
.rlab-env a{color:var(--accent);cursor:pointer;text-decoration:underline}
.rlab-empty{color:var(--muted);font-size:12.5px;padding:10px;font-style:italic}
.rlab-view{border-collapse:collapse;font:12px var(--rl-mono)}
.rlab-view th{position:sticky;top:0;background:var(--rl-head);text-align:left;padding:3px 8px;border-bottom:2px solid var(--rl-border);white-space:nowrap}
.rlab-view th small{display:block;color:var(--muted);font-weight:400}
.rlab-view td{padding:2px 8px;border-bottom:1px solid var(--rl-border);white-space:nowrap}
.rlab-view td.n{text-align:right}
.rlab-view td.rn{color:var(--muted);text-align:right}
.rlab-cap{font-size:12px;color:var(--muted);padding:4px 8px}
.rlab-help{padding:6px 10px;font-size:13.5px;line-height:1.45}
.rlab-help h4{margin:4px 0 6px;font-size:14px}
.rlab-help dt{font-weight:600;margin-top:4px}
.rlab-help dd{margin:0 0 0 14px;color:var(--muted)}
.rlab-plot{display:block;max-width:100%;height:auto}
.rlab-sol{font-size:13px}
.rlab-eng{display:inline-flex;align-items:center;gap:6px;margin-left:auto;font-size:12px;color:var(--muted);min-width:0;flex-wrap:wrap}
.rlab-top .rlab-eng select{font-size:12px;padding:2px 6px}
.rlab.webr .rlab-top .rlab-eng select{border-color:var(--accent);color:var(--accent);font-weight:600}
.rlab-st{font-size:11.5px;color:var(--muted);max-width:min(380px,100%);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rlab-st:empty{display:none}
.rlab-st.load{color:var(--accent)}
.rlab-st.load::before{content:"";display:inline-block;width:8px;height:8px;margin-right:5px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;vertical-align:-1px;animation:rlab-spin .8s linear infinite}
.rlab-st.ok{color:var(--good)}
.rlab-st.err{color:var(--bad)}
@keyframes rlab-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.rlab-st.load::before{animation:none}}
.rlab-tb button.rlab-restart{border-style:dashed}
.rlab.busy .rlab-tb button.pri{opacity:.65;cursor:progress}
.rlab-out .warn{color:color-mix(in srgb,var(--bad) 70%,var(--ink))}
.rlab-rplot{display:block;width:100%;height:100%;object-fit:contain;background:#fff}
.rlab-via{color:var(--muted);font-size:12px}
.rlab-rhelp h2{font-size:15px;margin:4px 0 8px}
.rlab-rhelp h3{font-size:13.5px;margin:10px 0 4px}
.rlab-rhelp table{border-collapse:collapse;font-size:12.5px;width:100%}
.rlab-rhelp td{padding:2px 6px;vertical-align:top;border-bottom:1px solid var(--rl-border)}
.rlab-rhelp pre,.rlab-rhelp code{font-family:var(--rl-mono);font-size:12px}
.rlab-rhelp pre{white-space:pre-wrap;background:var(--panel);border:1px solid var(--rl-border);border-radius:4px;padding:6px}
`;
  let cssInjected = false;
  function injectCSS() {
    if (cssInjected || typeof document === 'undefined') return; cssInjected = true;
    const st = document.createElement('style'); st.setAttribute('data-rlab', '1'); st.textContent = CSS; (document.head || document.documentElement).appendChild(st);
  }
  const STORE = 'sg.rlab';
  function loadStore() { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; } }
  function saveStore(o) { try { localStorage.setItem(STORE, JSON.stringify(o)); } catch (e) { /* ignore */ } }

  function envSummary(v) {
    if (isDF(v)) return v.nrow + ' obs. of ' + v.names.length + ' variable' + (v.names.length === 1 ? '' : 's') + (v.groups && v.groups.length ? ' (grouped by ' + v.groups.join(', ') + ')' : '');
    if (isFactor(v)) return 'Factor w/ ' + v.levels.length + ' levels ' + v.levels.slice(0, 4).map(quoteStr).join(',') + (v.levels.length > 4 ? ',..' : '');
    if (isVec(v)) { const ab = { character: 'chr', double: 'num', integer: 'int', logical: 'logi' }[v.type]; const h = fmtElems(takeVec(v, Array.from({ length: Math.min(6, v.v.length) }, (_, i) => i)), true).map(s => s.trim()); return ab + (v.v.length > 1 ? ' [1:' + v.v.length + '] ' : ' ') + h.join(' ') + (v.v.length > 6 ? ' ...' : ''); }
    if (isList(v)) return 'List of ' + v.v.length;
    if (v.t === 'closure') return 'function (' + v.params.map(p => p.name).join(', ') + ')';
    if (v.t === 'gg') return 'List of 9 (a ggplot object)';
    if (v.t === 'formula') return 'Class \'formula\'  ' + formatValue(v);
    return rclass(v)[0];
  }
  function viewTable(df, name) {
    const h = SG.h; const max = Math.min(df.nrow, 1000);
    const rn = df.rownames;
    const head = h('tr', null, h('th', null, ''), df.names.map((n, j) => h('th', null, n, h('small', null, typeAbbr(df.cols[j])))));
    const body = []; for (let i = 0; i < max; i++) body.push(h('tr', null, h('td', { class: 'rn' }, rn ? rn[i] : String(i + 1)), df.cols.map(c => { const s = c.levels ? asStrs(takeVec(c, [i]))[0] : c.type === 'double' ? (c.v[i] === null ? 'NA' : numStr(c.v[i])) : (c.v[i] === null ? 'NA' : c.type === 'logical' ? (c.v[i] ? 'TRUE' : 'FALSE') : String(c.v[i])); return h('td', { class: c.type === 'character' || c.levels ? '' : 'n' }, s ?? 'NA'); })));
    return h('div', null, h('div', { class: 'rlab-cap' }, name + ' — showing ' + max + ' of ' + df.nrow + ' rows, ' + df.names.length + ' columns'), h('table', { class: 'rlab-view' }, h('thead', null, head), h('tbody', null, body)));
  }

  /** find the statement around a cursor line (1-based) */
  function stmtAt(code, line) {
    try {
      const st = parse(code);
      let s = st.find(x => line >= x.line0 && line <= x.line1) || st.find(x => x.line0 > line);
      if (!s) return null;
      const lines = code.split('\n'); return { text: lines.slice(s.line0 - 1, s.line1).join('\n'), next: s.line1 + 1 };
    } catch (e) {
      const lines = code.split('\n'); let a = line - 1, b = line - 1;
      const cont = l => /(%>%|\|>|\+|,|\(|<-|=|&|\||-|\*|\/)\s*(#.*)?$/.test(l);
      while (a > 0 && cont(lines[a - 1])) a--;
      let txt = lines.slice(a, b + 1).join('\n');
      const open = t => { let d = 0; for (const ch of t.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '').replace(/#.*$/gm, '')) { if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) d--; } return d; };
      while (b < lines.length - 1 && (open(txt) > 0 || cont(lines[b]))) { b++; txt = lines.slice(a, b + 1).join('\n'); }
      return { text: txt, next: b + 2 };
    }
  }

  /* =====================================================================
     11b. Real-R (webR) bridge: lazy engine loading, R → internal value conversion, checker adapter
     ===================================================================== */
  const ENGINE_KEY = 'sg.rlab.engine';
  const SCRIPT_BASE = (() => { try { const s = typeof document !== 'undefined' && document.currentScript && document.currentScript.src; return s ? s.replace(/[^/]*$/, '') : 'js/'; } catch (e) { return 'js/'; } })();
  let engineLoad = null;
  function loadEngine() {
    if (SG.webr) return Promise.resolve();
    if (engineLoad) return engineLoad;
    engineLoad = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = SCRIPT_BASE + 'webr-engine.js'; s.async = true;
      s.onload = () => (SG.webr ? res() : rej(new Error('webr-engine.js loaded but did not initialise')));
      s.onerror = () => { engineLoad = null; rej(new Error('could not load js/webr-engine.js')); };
      (document.head || document.documentElement).appendChild(s);
    });
    return engineLoad;
  }
  const webrSupported = () => typeof WebAssembly === 'object' && typeof Worker !== 'undefined';
  function loadPref() { try { return localStorage.getItem(ENGINE_KEY) === 'webr' ? 'webr' : 'quick'; } catch (e) { return 'quick'; } }
  function savePref(v) { try { localStorage.setItem(ENGINE_KEY, v); } catch (e) { /* ignore */ } }
  const ENGINE_TIP = 'Quick (built-in): instant, offline teaching subset of R in JavaScript.\n' +
    'Real R (webR): genuine R 4.x compiled to WebAssembly (webR by Posit / r-wasm). First switch downloads ~20 MB from webr.r-wasm.org ' +
    '(cached afterwards); packages such as dplyr, ggplot2 and mlr3 are installed on demand from repo.r-wasm.org.\n' +
    'Limitation: this site cannot be cross-origin isolated, so a running computation cannot be interrupted — use "Restart R" to stop an endless loop.';

  const sv = x => (x && typeof x === 'object' && Array.isArray(x.values) && 'rtype' in x ? x.values[0] : x === undefined ? null : x);
  const arr = x => (x == null ? [] : Array.isArray(x) ? x : x && Array.isArray(x.values) && 'rtype' in x ? x.values : [x]);
  const objMap = (o, f) => { const r = {}; if (o && !Array.isArray(o) && typeof o === 'object' && !('rtype' in o)) Object.keys(o).forEach(k => { if (k !== '__names') r[k] = f(o[k]); }); return r; };
  /** exported R value (see .sg_export in webr-engine.js) → internal interpreter value; undefined = "no value" */
  function fromExport(x) {
    if (!x) return NULLV;
    const k = sv(x.k);
    if (k === 'none') return undefined;
    if (k === 'null') return NULLV;
    if (k === 'vec') {
      const type = sv(x.type) || 'character';
      const r = mk(type, arr(x.values).map(v => (v === undefined ? null : v)));
      if (x.levels) r.levels = arr(x.levels);
      if (x.names) r.names = arr(x.names);
      return r;
    }
    if (k === 'df') {
      const cols = arr(x.cols).map(fromExport);
      const d = mkDF(arr(x.names), cols, { tibble: !!sv(x.tibble), groups: arr(x.groups).length ? arr(x.groups) : null, rownames: x.rownames ? arr(x.rownames) : null });
      if (!cols.length) d.nrow = sv(x.nrow) || 0;
      return d;
    }
    if (k === 'closure') return { t: 'closure', params: arr(x.params).map(n => ({ name: n })), body: null, env: null, fromR: true };
    if (k === 'gg') {
      const ae = o => objMap(o, v => ({ text: sv(v) }));
      const f = x.facet ? { type: sv(x.facet.type), vars: arr(x.facet.vars), rows: arr(x.facet.rows), cols: arr(x.facet.cols) } : null;
      return { t: 'gg', aes: ae(x.aes), layers: arr(x.layers).map(l => ({ geom: sv(l.geom), aes: ae(l.aes), params: objMap(l.params, v => chr(arr(v))) })), labs: objMap(x.labs, sv), facet: f, fromR: true };
    }
    if (k === 'list') { const l = { t: 'list', v: arr(x.values).map(fromExport) }; if (x.names) l.names = arr(x.names); return l; }
    return { t: 'rother', cls: arr(x.cls) };
  }
  function fromSnapshot(s) {
    const vars = new Map(), info = [];
    arr(s.vars).forEach(v => { const n = sv(v.name); vars.set(n, fromExport(v.value)); info.push({ name: n, group: sv(v.group), summary: sv(v.summary) }); });
    const f = s.flags || {};
    const libs = new Set(arr(f.libs)); if (libs.has('tidyverse')) { libs.add('dplyr'); libs.add('ggplot2'); }
    const flags = { libs, libsUsed: new Set(), help: new Set(arr(f.help)), viewed: new Set(arr(f.viewed)), plotted: sv(f.plotted) || 0, lookedMpg: !!sv(f.looked), attached: arr(f.attached) };
    return {
      vars, info, flags, last: fromExport(s.last), lastPlot: fromExport(s.lastPlot) || null,
      help: s.help ? { topic: sv(s.help.topic), html: sv(s.help.html) } : null,
      view: s.view ? { name: sv(s.view.name), data: fromExport(s.view.data) } : null
    };
  }
  /** internal value → R literal (for calling learner functions in real R during validation) */
  function toRLit(v) {
    if (!v || v.t === 'null') return 'NULL';
    if (!isVec(v)) return 'NULL';
    const one = x => {
      if (x === null) return v.type === 'character' ? 'NA_character_' : v.type === 'integer' ? 'NA_integer_' : v.type === 'double' ? 'NA_real_' : 'NA';
      if (v.type === 'character') return JSON.stringify(String(x));
      if (v.type === 'logical') return x ? 'TRUE' : 'FALSE';
      if (x === Infinity) return 'Inf'; if (x === -Infinity) return '-Inf'; if (Number.isNaN(x)) return 'NaN';
      return String(x) + (v.type === 'integer' ? 'L' : '');
    };
    const body = 'c(' + v.v.map(one).join(', ') + ')';
    return v.levels ? 'factor(' + JSON.stringify(v.levels) + '[' + body + '], levels = c(' + v.levels.map(l => JSON.stringify(l)).join(', ') + '))' : body;
  }
  const NEED = new Error('__rlab_need__');
  function rCheckEnv(snap, ctx) {
    return {
      S: { flags: snap.flags, lastPlot: snap.lastPlot, global: { vars: snap.vars } }, flags: snap.flags,
      get: n => snap.vars.get(n), has: n => snap.vars.has(n), vars: () => Array.from(snap.vars.keys()),
      call(fname, argVals) {
        const args = argVals.map(toRLit); const key = fname + '\u0001' + args.join('\u0001');
        if (ctx.calls.has(key)) { const r = ctx.calls.get(key); if (r.err) throw new RError(r.err); return r.val; }
        ctx.needs.push({ kind: 'call', key, fname, args }); throw NEED;
      }
    };
  }
  const BASE_PKGS = new Set(['base', 'stats', 'utils', 'graphics', 'grDevices', 'methods', 'datasets', 'tools', 'grid', 'parallel', 'splines', 'stats4', 'tcltk', 'compiler', 'webr']);
  const TIDY_CORE = ['dplyr', 'ggplot2', 'tidyr', 'tibble', 'purrr', 'stringr', 'forcats'];
  /** packages a piece of code needs (library()/require()/pkg::) */
  function codePkgs(code) {
    const s = new Set(); const src = String(code).replace(/(["'])(?:\\.|(?!\1).)*\1/g, m => (/^["'][A-Za-z][A-Za-z0-9.]*["']$/.test(m) ? m : '""')).replace(/#.*$/gm, '');
    let m; const re1 = /\b(?:library|require|requireNamespace)\s*\(\s*["']?([A-Za-z][A-Za-z0-9.]*)/g;
    while ((m = re1.exec(src))) s.add(m[1]);
    const re2 = /\b([A-Za-z][A-Za-z0-9.]*):::?[A-Za-z._]/g; while ((m = re2.exec(src))) s.add(m[1]);
    if (s.has('tidyverse')) { s.delete('tidyverse'); TIDY_CORE.forEach(p => s.add(p)); }
    if (Array.from(s).some(p => /^mlr3/.test(p))) { s.add('mlr3'); s.add('rpart'); }
    if (/["']classif\.rpart|["']regr\.rpart/.test(code)) s.add('rpart');
    return Array.from(s).filter(p => !BASE_PKGS.has(p));
  }
  /** packages pre-attached for an exercise (the built-in engine has dplyr + ggplot2 + mpg "pre-loaded") */
  function exPkgs(ex) {
    if (!ex) return [];
    if (ex.pkgs) return ex.pkgs.slice();
    return /%>%|\bmpg\b|ggplot|as_tibble|summari[sz]e|group_by|\|>/.test((ex.solution || '') + (ex.starter || '')) ? ['dplyr', 'ggplot2'] : [];
  }
  function missingMsg(missing) {
    if (missing.some(p => /^mlr3/.test(p))) return 'mlr3 not available in browser R; use the built-in engine / RStudio. (missing: ' + missing.join(', ') + ')';
    return 'Package' + (missing.length > 1 ? 's ' : ' ') + missing.join(', ') + (missing.length > 1 ? ' are' : ' is') + ' not available in browser R (repo.r-wasm.org) — try it in RStudio.';
  }
  function helpNode(html) {
    const d = SG.h('div', { class: 'rlab-help rlab-rhelp' });
    try {
      const doc = new DOMParser().parseFromString(String(html), 'text/html');
      doc.querySelectorAll('script,style,link,meta,img,iframe,object,embed,form,input,button,title').forEach(n => n.remove());
      doc.querySelectorAll('*').forEach(n => { Array.from(n.attributes).forEach(a => { if (/^on/i.test(a.name) || ['href', 'src', 'style', 'srcset', 'action'].includes(a.name)) n.removeAttribute(a.name); }); });
      Array.from(doc.body.childNodes).forEach(n => d.appendChild(document.importNode(n, true)));
    } catch (e) { d.textContent = '(help page unavailable)'; }
    return d;
  }
  let mountSeq = 0;
  const MLR3_FREE = { id: '__mlr3', realOnly: true, pkgs: ['mlr3', 'mlr3learners', 'rpart'], title: 'Free play: mlr3 (Real R only)',
    prompt: '<p><b>mlr3 playground — Real R only.</b> Switch the engine to <b>Real R (webR)</b>; <code>mlr3</code>, <code>mlr3learners</code> and <code>rpart</code> are installed on demand from repo.r-wasm.org (first time ≈ 15–20 s). Built-in tasks: <code>tsk("iris")</code>, <code>tsk("penguins")</code> (needs palmerpenguins), <code>tsk("mtcars")</code>, <code>tsk("sonar")</code> (needs mlbench). Nothing is checked.</p>',
    starter: '# mlr3 in real R (webR)\nlibrary(mlr3)\nlibrary(mlr3learners)\nset.seed(1)\n\ntask = tsk("iris")\nlearner = lrn("classif.rpart", cp = 0.01)\nsplit = partition(task, ratio = 0.67)\n\nlearner$train(task, row_ids = split$train)\npred = learner$predict(task, row_ids = split$test)\npred$confusion\npred$score(msr("classif.acc"))\n\nrr = resample(task, learner, rsmp("cv", folds = 3))\nrr$aggregate(msr("classif.acc"))\n',
    hints: [], solution: '' };

  function mount(el, opts) {
    opts = opts || {};
    injectCSS();
    const h = SG.h;
    let list = (opts.exercises || EXERCISES.map(e => e.id)).map(e => typeof e === 'string' ? EX_BY_ID[e] : prepareExercise(e)).filter(Boolean);
    const freePlay = opts.freePlay !== undefined ? opts.freePlay : list.length !== 1;
    const FREE = { id: '__free', title: 'Free play (no exercise)', prompt: '<p><b>Free play.</b> Datasets <code>mpg</code> and <code>mtcars</code> are pre-loaded. Try anything from the supported subset: vectors, data frames, functions, loops, dplyr verbs with <code>%&gt;%</code>, ggplot2 layers, <code>?mpg</code>, <code>View(mpg)</code>.</p>', promptR: '<p><b>Free play — real R (webR).</b> This is genuine R: anything goes. <code>dplyr</code> + <code>ggplot2</code> are attached (so <code>mpg</code> is there), <code>mtcars</code> is base R; <code>library(pkg)</code> installs other packages on demand from repo.r-wasm.org. <code>?mpg</code> shows the real help page, <code>View(mpg)</code> opens the Viewer.</p>', starter: '# Free play — Ctrl+Enter runs the current line / pipe chain\nlibrary(tidyverse)\n\nmpg %>%\n  filter(class == "suv") %>%\n  count(manufacturer, sort = TRUE)\n\nggplot(mpg, aes(x = displ, y = hwy, colour = drv)) +\n  geom_point() +\n  geom_smooth(method = "lm")\n', hints: [], solution: '' };
    if (freePlay) list = list.concat([FREE, MLR3_FREE]);
    const store = loadStore(); store.solved = store.solved || {};
    const drafts = {};
    let cur = null, S = null, lastVal, hintN = 0, savedCode = null, disposed = false;
    const consoleHist = []; let histPos = 0; let pendingConsole = '';
    // Real-R (webR) state
    const mid = 'm' + (++mountSeq);
    let engine = 'quick', lastSnap = null, rImg = null, preparedGen = -1, preparedFor = null, runTok = 0, running = 0, unsubStatus = null;
    const refCache = {};

    const root = h('div', { class: 'rlab' + (opts.compact || list.length === 1 ? ' compact' : '') });
    const sel = h('select', { 'aria-label': 'Choose an exercise' });
    const badge = h('span', { class: 'rlab-badge' }, '');
    const engSel = h('select', { 'aria-label': 'R engine', title: ENGINE_TIP },
      h('option', { value: 'quick' }, 'Quick (built-in)'), h('option', { value: 'webr' }, 'Real R (webR)'));
    const stEl = h('span', { class: 'rlab-st', 'aria-live': 'polite', title: ENGINE_TIP }, '');
    const top = h('div', { class: 'rlab-top' }, list.length > 1 ? sel : h('b', null, list[0] ? list[0].title : 'R Lab'), badge,
      h('span', { class: 'rlab-eng', title: ENGINE_TIP }, h('span', null, 'Engine'), engSel, stEl));
    const restartBtn = h('button', { type: 'button', title: 'Restart R: kill the webR worker and start a fresh R session (the only way to stop a runaway computation — webR cannot be interrupted on this site). Affects every R Lab on the page.', class: 'rlab-restart', onclick: () => restartR() }, '⟳ Restart R');
    restartBtn.hidden = true;
    const promptBox = h('div', { class: 'rlab-prompt' });
    const fb = h('div', { class: 'rlab-fb', 'aria-live': 'polite' });
    const btn = (label, title, fn, cls) => h('button', { type: 'button', title, class: cls || '', onclick: fn }, label);
    const tb = h('div', { class: 'rlab-tb', role: 'toolbar' },
      btn('▶ Run', 'Run current line / selection (Ctrl+Enter)', () => runCurrent(), 'pri'),
      btn('Run all', 'Run the whole script (Ctrl+Shift+Enter)', () => runAll()),
      btn('Reset', 'Reset code, console and environment', () => reset()),
      btn('Hint', 'Show the next hint', () => hint()),
      btn('Show solution', 'Load the official solution into the editor', () => solution()),
      restartBtn,
      h('span', { class: 'rlab-kbd' }, 'Ctrl+Enter run · Ctrl+Shift+M %>%'));
    // panes
    const gut = h('pre', { class: 'rlab-gut', 'aria-hidden': 'true' }, '1');
    const ta = h('textarea', { class: 'rlab-ta', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', 'aria-label': 'R script editor' });
    const pane = (area, headKids, body) => h('div', { class: 'rlab-pane', style: { gridArea: area } }, h('div', { class: 'rlab-ph' }, headKids), body);
    const srcBody = h('div', { class: 'rlab-pb', style: { overflow: 'hidden' } }, h('div', { class: 'rlab-ed' }, gut, ta));
    const out = h('div', { class: 'rlab-out', role: 'log', 'aria-label': 'R console output' });
    const prompt = h('span', null, '>');
    const cin = h('input', { type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Console input' });
    const conBody = h('div', { class: 'rlab-pb', style: { overflow: 'hidden' } }, h('div', { class: 'rlab-con' }, out, h('div', { class: 'rlab-in' }, prompt, cin)));
    const envBody = h('div', { class: 'rlab-pb' });
    const plotBody = h('div', { class: 'rlab-pb' });
    const tabs = {};
    const mkTab = (k, label) => (tabs[k] = h('button', { type: 'button', class: 'tab', onclick: () => showTab(k) }, label));
    const grid = h('div', { class: 'rlab-grid' },
      pane('src', [h('span', { class: 'tab on' }, 'Source · script.R')], srcBody),
      pane('env', [h('span', { class: 'tab on' }, 'Environment'), h('span', { class: 'sp' }), h('span', { class: 'mini' }, 'Global Environment')], envBody),
      pane('con', [h('span', { class: 'tab on' }, 'Console'), h('span', { class: 'sp' }), h('button', { type: 'button', class: 'mini', title: 'Clear console', onclick: () => { out.textContent = ''; } }, 'clear')], conBody),
      pane('plot', [mkTab('plots', 'Plots'), mkTab('viewer', 'Viewer'), mkTab('help', 'Help')], plotBody));
    root.append(top, promptBox, tb, grid, fb);
    el.appendChild(root);

    let tab = 'plots'; const tabContent = { plots: null, viewer: null, help: null }; let lastPlot = null;
    function showTab(k) { tab = k; Object.keys(tabs).forEach(t => tabs[t].classList.toggle('on', t === k)); plotBody.textContent = ''; if (k === 'plots' && engine === 'webr' && rImg) drawRImg(); else if (k === 'plots' && lastPlot) drawPlot(); else if (tabContent[k]) plotBody.appendChild(tabContent[k]); else plotBody.appendChild(h('div', { class: 'rlab-empty' }, k === 'plots' ? 'Plots appear here when you print a ggplot.' : k === 'viewer' ? 'Run View(mpg) to browse a data frame.' : 'Run ?mpg or help(filter) to read documentation.')); }
    function drawPlot() {
      plotBody.textContent = '';
      const W = Math.max(280, plotBody.clientWidth || 520), H = Math.max(220, (plotBody.clientHeight || 300) - 4);
      const r = renderGG(lastPlot, W, H, S); plotBody.appendChild(r.svg); return r;
    }
    function drawRImg() {
      plotBody.textContent = '';
      const c = h('canvas', { class: 'rlab-rplot', role: 'img', 'aria-label': 'R plot' }); c.width = rImg.width; c.height = rImg.height;
      try { c.getContext('2d').drawImage(rImg, 0, 0); } catch (e) { /* ignore */ }
      plotBody.appendChild(c);
    }
    const width = () => { const w = out.clientWidth; return w ? Math.max(30, Math.min(120, Math.floor((w - 16) / 7.6))) : 80; };
    function line(text, cls) { const d = h('div', { class: cls === 'note' ? 'rnote' : cls }, text); out.appendChild(d); while (out.childNodes.length > 1500) out.removeChild(out.firstChild); out.scrollTop = out.scrollHeight; }
    function newSession() {
      S = makeSession({
        width,
        onOutput: (t, cls) => line(t, cls),
        onEcho: code => line(code.split('\n').map((l, i) => (i ? '+ ' : '> ') + l).join('\n'), 'echo'),
        onPlot: gg => { lastPlot = gg; tab = 'plots'; showTab('plots'); const r = drawPlot(); r.messages.forEach(m => line(m, 'msg')); },
        onView: (df, nm) => { tabContent.viewer = viewTable(df, nm); showTab('viewer'); },
        onHelp: (nm, html) => { tabContent.help = h('div', { class: 'rlab-help', html }); showTab('help'); }
      });
      lastVal = undefined;
    }
    function refreshEnv() {
      if (engine === 'webr') { refreshEnvR(lastSnap); return; }
      envBody.textContent = '';
      const names = S.vars().sort();
      if (!names.length) { envBody.appendChild(h('div', { class: 'rlab-empty' }, 'Environment is empty. Datasets mpg and mtcars are available (like a loaded package).')); return; }
      const data = names.filter(n => isDF(S.get(n))), fns = names.filter(n => isFn(S.get(n))), valsN = names.filter(n => !data.includes(n) && !fns.includes(n));
      const rows = [];
      const grp = (t, arr, mkCell) => { if (!arr.length) return; rows.push(h('tr', { class: 'grp' }, h('td', { colspan: 2 }, t))); arr.forEach(n => rows.push(h('tr', null, h('td', null, mkCell(n)), h('td', { class: 'v' }, envSummary(S.get(n)))))); };
      grp('Data', data, n => h('a', { title: 'View ' + n, onclick: () => { tabContent.viewer = viewTable(S.get(n), n); showTab('viewer'); } }, n));
      grp('Values', valsN, n => n); grp('Functions', fns, n => n);
      envBody.appendChild(h('table', { class: 'rlab-env' }, h('tbody', null, rows)));
    }
    function updateGutter() { const n = ta.value.split('\n').length; let s = ''; for (let i = 1; i <= n; i++) s += i + '\n'; gut.textContent = s; gut.scrollTop = ta.scrollTop; }
    function exec(code) {
      if (!code.trim()) return;
      if (engine === 'webr') return execR(code);
      const r = S.run(code); if (r.ran.length || r.last !== undefined) lastVal = r.last === undefined ? lastVal : r.last;
      if (r.error) lastVal = r.ran.length ? r.last : lastVal;
      refreshEnv(); validate(r);
    }
    function runCurrent() {
      const a = ta.selectionStart, b = ta.selectionEnd;
      if (b > a) { exec(ta.value.slice(a, b)); return; }
      const lineNo = ta.value.slice(0, a).split('\n').length;
      const s = stmtAt(ta.value, lineNo); if (!s) return;
      exec(s.text);
      const lines = ta.value.split('\n'); let nl = s.next; while (nl <= lines.length && !lines[nl - 1].trim()) nl++;
      if (nl <= lines.length) { const pos = lines.slice(0, nl - 1).join('\n').length + (nl > 1 ? 1 : 0); ta.selectionStart = ta.selectionEnd = pos; }
    }
    function runAll() { return exec(ta.value); }
    function validate(r) {
      if (!cur || cur.id === '__free' || cur.realOnly) return;
      let res;
      try { res = cur.check(checkEnv(S), lastVal, ta.value); } catch (e) { res = { ok: false, msg: 'Checker could not read your result (' + SG.esc(e.message) + ').' }; }
      showFb(res);
      if (res.ok && !store.solved[cur.id]) { store.solved[cur.id] = Date.now(); saveStore(store); fillSelect(); }
      setBadge();
    }
    function showFb(res, extra) {
      fb.className = 'rlab-fb ' + (res ? (res.ok ? 'ok' : 'bad') : '');
      fb.innerHTML = res ? (res.ok ? '✓ ' : '✗ ') + res.msg : (extra || '');
    }
    function setBadge() { if (!cur || cur.id === '__free' || cur.realOnly) { badge.textContent = 'free play'; badge.className = 'rlab-badge'; return; } const ok = !!store.solved[cur.id]; badge.textContent = ok ? '✓ solved' : 'not solved yet'; badge.className = 'rlab-badge' + (ok ? ' ok' : ''); }
    function fillSelect() { const v = sel.value; sel.textContent = ''; list.forEach(e => sel.appendChild(h('option', { value: e.id }, (store.solved[e.id] ? '✓ ' : '') + e.title))); sel.value = v || (cur && cur.id) || list[0].id; }
    function hint() {
      if (!cur || !cur.hints || !cur.hints.length) { showFb(null, 'No hints in free play — try <code>?mpg</code>, <code>glimpse(mpg)</code> or <code>View(mpg)</code>.'); return; }
      hintN = Math.min(hintN + 1, cur.hints.length);
      fb.className = 'rlab-fb'; fb.innerHTML = cur.hints.slice(0, hintN).map((t, i) => '<div class="rlab-hint">💡 Hint ' + (i + 1) + '/' + cur.hints.length + ': ' + t + '</div>').join('');
    }
    function solution() {
      if (!cur || !cur.solution) return;
      if (savedCode === null) savedCode = ta.value;
      ta.value = cur.solution; updateGutter();
      fb.className = 'rlab-fb'; fb.textContent = '';
      fb.appendChild(h('div', null, 'Official solution loaded into the editor — press ', h('b', null, 'Run all'), ' to see it validate. '));
      fb.appendChild(h('button', { type: 'button', class: 'mini', style: { cursor: 'pointer' }, onclick: () => { if (savedCode !== null) { ta.value = savedCode; savedCode = null; updateGutter(); fb.textContent = 'Your code is back.'; } } }, '↩ restore my code'));
    }
    function reset() { if (!cur) return; ta.value = cur.starter; drafts[cur.id] = ta.value; savedCode = null; hintN = 0; out.textContent = ''; lastPlot = null; rImg = null; lastSnap = null; tabContent.viewer = tabContent.help = null; newSession(); refreshEnv(); showTab('plots'); updateGutter(); intro(); }
    function intro() {
      promptBox.innerHTML = (engine === 'webr' && cur.promptR) || cur.prompt;
      if (engine === 'webr') { introR(); return; }
      line('R version 4.x (simulated) — practice console. Only a teaching subset of R is supported.\nType code below or in the script and press Ctrl+Enter.', 'note');
      if (cur.realOnly) { showFb(null, 'This playground needs <b>Real R (webR)</b> — switch the engine at the top right. The built-in engine does not know mlr3.'); return; }
      showFb(null, cur.id === '__free' ? 'Free play: nothing is checked.' : 'Run your code — it is checked automatically after every run (results are compared, not code text).');
    }
    function load(id) {
      if (cur) drafts[cur.id] = ta.value;
      cur = list.find(e => e.id === id) || list[0]; hintN = 0; savedCode = null;
      promptBox.innerHTML = cur.prompt; ta.value = drafts[cur.id] !== undefined ? drafts[cur.id] : cur.starter;
      out.textContent = ''; lastPlot = null; rImg = null; lastSnap = null; tabContent.viewer = tabContent.help = null;
      newSession(); refreshEnv(); showTab('plots'); updateGutter(); setBadge(); intro();
      if (list.length > 1) sel.value = cur.id;
    }
    /* ---------- Real R (webR) engine ---------- */
    let mq = Promise.resolve(), preparing = null;
    function onStatus(s) {
      if (disposed || !s) return;
      stEl.textContent = engine === 'webr' ? s.text : '';
      stEl.className = 'rlab-st ' + ({ download: 'load', init: 'load', install: 'load', busy: 'load', restart: 'load', ready: 'ok', error: 'err' }[s.phase] || '');
      if (s.phase === 'restart') { preparedGen = -1; preparing = null; running = 0; mq = Promise.resolve(); root.classList.remove('busy'); }
    }
    function fallbackQuick(why) {
      engine = 'quick'; engSel.value = 'quick'; savePref('quick'); restartBtn.hidden = true; root.classList.remove('webr', 'busy');
      stEl.textContent = ''; stEl.className = 'rlab-st';
      out.textContent = ''; rImg = null; lastSnap = null; newSession(); refreshEnv(); showTab('plots');
      line('Real R could not be loaded: ' + why + '\nSwitched back to the built-in Quick engine (works offline).', 'err');
      line('R version 4.x (simulated) — practice console. Only a teaching subset of R is supported.', 'note');
      showFb(null, '⚠ Real R (webR) is not available right now (' + SG.esc(why) + '). You are back on the built-in <b>Quick</b> engine — everything still runs and is checked.');
    }
    async function setEngine(e) {
      e = e === 'webr' ? 'webr' : 'quick';
      if (e === engine) return;
      engine = e; engSel.value = e; savePref(e);
      restartBtn.hidden = e !== 'webr'; root.classList.toggle('webr', e === 'webr'); root.classList.remove('busy');
      out.textContent = ''; lastPlot = null; rImg = null; lastSnap = null; tabContent.viewer = tabContent.help = null; showTab('plots');
      if (e === 'quick') { stEl.textContent = ''; stEl.className = 'rlab-st'; newSession(); refreshEnv(); intro(); return; }
      if (!webrSupported()) { fallbackQuick('this browser has no WebAssembly / Web Worker support'); return; }
      refreshEnvR(null);
      line('Switching to Real R (webR) …', 'note');
      try {
        await loadEngine();
        if (!unsubStatus) unsubStatus = SG.webr.onStatus(onStatus);
        onStatus(SG.webr.status());
        if (!SG.webr.ready) line('Downloading R (webR ' + SG.webr.VERSION + ' from webr.r-wasm.org) — ' + SG.webr.SIZE_HINT + ', first time only, cached by the browser afterwards. The page stays usable meanwhile.', 'note');
        await SG.webr.start();
      } catch (err) { if (engine === 'webr' && !disposed) fallbackQuick(err && err.message || String(err)); return; }
      if (engine !== 'webr' || disposed) return;
      out.textContent = '';
      intro();
    }
    function introR() {
      const st = SG.webr && SG.webr.status();
      line((st && st.rversion ? st.rversion : 'R') + ' — real R running in your browser via webR ' + (SG.webr ? SG.webr.VERSION : '') + ' (WebAssembly, by Posit).\nPackages are installed on demand from repo.r-wasm.org. No interrupt here: use "Restart R" to stop a runaway loop.', 'note');
      showFb(null, cur.realOnly || cur.id === '__free' ? 'Free play in real R: nothing is checked.' : 'Real R: after every run your result is compared with the official solution evaluated in R.');
      prepareR().catch(err => line('Error (webR): ' + (err && err.message || err), 'err'));
    }
    function prepareR() {
      if (preparing && preparing.ex === cur) return preparing.p;
      const want = cur;
      const p = (async () => {
        await loadEngine(); await SG.webr.start();
        const g = SG.webr.generation;
        await SG.webr.resetEnv(mid);
        const pk = exPkgs(want);
        if (pk.length) {
          const r = await SG.webr.ensurePkgs(pk, t => line(t, 'note'));
          if (r.missing.length) line(missingMsg(r.missing), 'err');
          const ok = pk.filter(x => !r.missing.includes(x));
          if (ok.length) {
            await SG.webr.evalQuiet('suppressPackageStartupMessages({' + ok.map(x => 'base::library(' + JSON.stringify(x) + ', character.only = TRUE)').join('; ') + '})');
            if (want === cur && !want.realOnly) line('Attached for this exercise: ' + ok.join(', ') + ' (mpg ships with ggplot2; the Quick engine pre-loads them too).', 'note');
          }
        }
        preparedGen = g; preparedFor = want;
        if (want === cur && engine === 'webr') refreshEnvR(lastSnap);
      })();
      preparing = { ex: want, p };
      p.then(() => { if (preparing && preparing.p === p) preparing = null; }, () => { if (preparing && preparing.p === p) preparing = null; });
      return p;
    }
    function refreshEnvR(snap) {
      envBody.textContent = '';
      if (!snap || !snap.info.length) { envBody.appendChild(h('div', { class: 'rlab-empty' }, 'Environment is empty (real R session' + (exPkgs(cur).length ? ' — dplyr + ggplot2 attached, so mpg and mtcars are available' : ' — mtcars is part of base R') + ').')); return; }
      const rows = [];
      ['Data', 'Values', 'Functions'].forEach(g => {
        const items = snap.info.filter(i => i.group === g); if (!items.length) return;
        rows.push(h('tr', { class: 'grp' }, h('td', { colspan: 2 }, g)));
        items.forEach(i => { const v = snap.vars.get(i.name); rows.push(h('tr', null, h('td', null, g === 'Data' && isDF(v) ? h('a', { title: 'View ' + i.name, onclick: () => { tabContent.viewer = viewTable(v, i.name); showTab('viewer'); } }, i.name) : i.name), h('td', { class: 'v' }, i.summary || ''))); });
      });
      envBody.appendChild(h('table', { class: 'rlab-env' }, h('tbody', null, rows)));
    }
    function execR(code) {
      running++; root.classList.add('busy');
      const done = () => { running = Math.max(0, running - 1); if (!running) root.classList.remove('busy'); };
      const p = mq.then(() => execR0(code)).then(done, done);
      mq = p;
      return p;
    }
    async function execR0(code) {
      try {
        await loadEngine(); await SG.webr.start();
        if (preparedGen !== SG.webr.generation || preparedFor !== cur) await prepareR();
        const pk = codePkgs(code);
        if (pk.length) { const r = await SG.webr.ensurePkgs(pk, t => line(t, 'note')); if (r.missing.length) line(missingMsg(r.missing), 'err'); }
        const pw = plotBody.clientWidth || 520, ph = plotBody.clientHeight || 320;
        const r = await SG.webr.run(mid, code, { width: width(), plotW: pw - 2, plotH: ph - 4 });
        if (disposed || engine !== 'webr') return;
        r.out.forEach(o => line(o.text, o.cls));
        if (r.images.length) { rImg = r.images[r.images.length - 1]; showTab('plots'); }
        const snap = fromSnapshot(await SG.webr.snapshot(mid)); lastSnap = snap;
        if (snap.help) { tabContent.help = helpNode(snap.help.html); showTab('help'); }
        if (snap.view && isDF(snap.view.data)) { tabContent.viewer = viewTable(snap.view.data, snap.view.name); showTab('viewer'); }
        refreshEnvR(snap);
        await validateR(snap);
      } catch (e) { if (!disposed && engine === 'webr') line('Error (webR): ' + (e && e.message || e), 'err'); }
    }
    function applyRes(res) {
      showFb(res);
      if (res.ok && !store.solved[cur.id]) { store.solved[cur.id] = Date.now(); saveStore(store); if (list.length > 1) fillSelect(); }
      setBadge();
    }
    function builtinFallback(err) {
      let res;
      try { const S2 = makeSession({ onPlot: () => {} }); const r = S2.run(ta.value, { echo: false }); res = cur.check(checkEnv(S2), r.last, ta.value); }
      catch (e) { res = { ok: false, msg: 'Checker could not read your result (' + SG.esc(((err || e) && (err || e).message) || '') + ').' }; }
      applyRes(Object.assign({}, res, { msg: res.msg + ' <span class="rlab-via">· checked by built-in engine</span>' }));
    }
    /** validate in real R: the exercise's own check runs on values exported from R; reference = solution evaluated in R */
    async function validateR(snap) {
      if (!cur || cur.id === '__free' || cur.realOnly) return;
      const ex = cur, code = ta.value, g = SG.webr.generation;
      const rc = refCache[g] || (refCache[g] = {});
      const ctx = { calls: new Map(), needs: [] };
      let res = null, err = null;
      try {
        for (let it = 0; it < 12; it++) {
          ctx.needs = []; err = null; res = null;
          RREF = e => { if (rc[e.id]) return rc[e.id]; ctx.needs.push({ kind: 'ref', ex: e }); throw NEED; };
          try { res = ex.check(rCheckEnv(snap, ctx), snap.last, code); } catch (e) { if (e !== NEED) err = e; } finally { RREF = null; }
          if (!ctx.needs.length) break;
          const seen = new Set();
          for (const nd of ctx.needs) {
            if (nd.kind === 'ref') {
              if (rc[nd.ex.id]) continue;
              const rr = await SG.webr.ref(nd.ex.solution); const vars = new Map();
              arr(rr.vars).forEach(v => vars.set(sv(v.name), fromExport(v.value)));
              rc[nd.ex.id] = { S: { global: { vars } }, last: fromExport(rr.last) };
            } else if (!seen.has(nd.key)) {
              seen.add(nd.key);
              const r = await SG.webr.call(mid, nd.fname, nd.args);
              ctx.calls.set(nd.key, r && sv(r.k) === 'error' ? { err: sv(r.msg) } : { val: fromExport(r) });
            }
          }
        }
      } catch (e) { err = e; res = null; }
      if (ex !== cur || engine !== 'webr') return;
      if (!res || err || typeof res.msg !== 'string') { builtinFallback(err); return; }
      applyRes(Object.assign({}, res, { msg: res.msg + ' <span class="rlab-via">· validated in real R</span>' }));
    }
    async function restartR() {
      if (!SG.webr) return;
      out.textContent = ''; rImg = null; lastSnap = null; tabContent.viewer = tabContent.help = null; showTab('plots'); refreshEnvR(null);
      line('Restarting R …', 'note');
      try { await SG.webr.restart(); } catch (e) { fallbackQuick(e && e.message || String(e)); return; }
      if (engine === 'webr' && !disposed) { out.textContent = ''; intro(); }
    }
    // editor events
    ta.addEventListener('input', () => { updateGutter(); if (cur) drafts[cur.id] = ta.value; });
    ta.addEventListener('scroll', () => { gut.scrollTop = ta.scrollTop; });
    const insert = s => { const a = ta.selectionStart, b = ta.selectionEnd; ta.value = ta.value.slice(0, a) + s + ta.value.slice(b); ta.selectionStart = ta.selectionEnd = a + s.length; updateGutter(); if (cur) drafts[cur.id] = ta.value; };
    ta.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (e.shiftKey) runAll(); else runCurrent(); return; }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'M' || e.key === 'm')) { e.preventDefault(); insert(' %>% '); return; }
      if (e.altKey && e.key === '-') { e.preventDefault(); insert(' <- '); return; }
      if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); insert('  '); return; }
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.shiftKey) { // keep indentation
        const a = ta.selectionStart; const ls = ta.value.lastIndexOf('\n', a - 1) + 1; const ind = /^\s*/.exec(ta.value.slice(ls, a))[0]; const prev = ta.value.slice(ls, a).trimEnd();
        e.preventDefault(); insert('\n' + ind + (/(%>%|\|>|\+|\{|\()$/.test(prev) && !ind ? '  ' : ''));
      }
    });
    cin.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault(); const code = (pendingConsole ? pendingConsole + '\n' : '') + cin.value; cin.value = '';
        try { parse(code); } catch (err) { if (err.incomplete) { pendingConsole = code; prompt.textContent = '+'; return; } }
        pendingConsole = ''; prompt.textContent = '>';
        if (code.trim()) { consoleHist.push(code); histPos = consoleHist.length; }
        exec(code);
      } else if (e.key === 'ArrowUp') { if (histPos > 0) { histPos--; cin.value = consoleHist[histPos]; } e.preventDefault(); }
      else if (e.key === 'ArrowDown') { if (histPos < consoleHist.length) { histPos++; cin.value = consoleHist[histPos] || ''; } e.preventDefault(); }
      else if (e.key === 'Escape') { pendingConsole = ''; prompt.textContent = '>'; cin.value = ''; }
    });
    sel.addEventListener('change', () => load(sel.value));
    engSel.addEventListener('change', () => setEngine(engSel.value));
    // responsive
    let ro = null, rt = 0;
    const onResize = () => { const w = root.clientWidth; root.classList.toggle('narrow', w > 0 && w < 760); if (tab === 'plots' && lastPlot) { clearTimeout(rt); rt = setTimeout(() => { if (!disposed) try { drawPlot(); } catch (e) { /* ignore */ } }, 120); } };
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(onResize); ro.observe(root); }
    if (list.length > 1) fillSelect();
    load(opts.start && list.some(e => e.id === opts.start) ? opts.start : list[0].id);
    onResize();
    if (loadPref() === 'webr' && opts.engine !== 'quick') setEngine('webr');
    const api = { run: code => exec(code), runAll, runCurrent, load, setEngine: e => setEngine(e), get engine() { return engine; }, get snapshot() { return lastSnap; }, get session() { return S; }, get editor() { return ta; }, get feedback() { return fb; }, destroy() { disposed = true; if (unsubStatus) unsubStatus(); if (ro) ro.disconnect(); clearTimeout(rt); if (root.parentNode) root.parentNode.removeChild(root); } };
    root._rlab = api;
    const cleanup = () => api.destroy(); cleanup.api = api;
    return cleanup;
  }
  /* =====================================================================
     12. Validation helpers + exercises
     ===================================================================== */
  function checkEnv(S) {
    return {
      S, flags: S.flags,
      get: n => S.global.vars.get(n),
      has: n => S.global.vars.has(n),
      vars: () => S.vars(),
      call(fname, argVals) { const f = S.global.vars.get(fname); if (!isFn(f)) return undefined; CUR_S = S; const q = makeSession({}); void q; return callFn(f, argVals.map(v => ({ name: null, value: v })), S.global, quietS(S), fname); }
    };
  }
  function quietS(S) { return Object.assign({}, S, { write() {}, printValue() {}, help() {}, view() {} }); }
  const solCache = {};
  let RREF = null; // set while validating in Real-R mode: reference results computed by real R
  function runSolution(ex) {
    if (RREF) return RREF(ex);
    if (solCache[ex.id]) return solCache[ex.id];
    const S = makeSession({ onPlot: () => {} });
    const r = S.run(ex.solution, { echo: false });
    if (r.error) throw new Error('solution of ' + ex.id + ' fails: ' + r.error.message);
    return (solCache[ex.id] = { S, last: r.last });
  }
  const near = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)));
  function vecVals(v) { return v.levels ? asStrs(v) : v.type === 'logical' ? v.v : v.type === 'character' ? v.v : v.v; }
  function sameVec(a, b) { if (!isVec(a) || !isVec(b)) return false; const x = vecVals(a), y = vecVals(b); if (x.length !== y.length) return false; const str = a.type === 'character' || b.type === 'character' || a.levels || b.levels; return x.every((v, i) => str ? String(v) === String(y[i]) : near(v === true ? 1 : v === false ? 0 : v, y[i] === true ? 1 : y[i] === false ? 0 : y[i])); }
  const showV = (v, n) => { const s = asStrs(v).slice(0, n || 6).map(x => x === null ? 'NA' : x); return s.join(', ') + (v.v.length > (n || 6) ? ', …' : ''); };
  function cmpVecMsg(name, got, exp) {
    if (got === undefined) return { ok: false, msg: 'There is no variable <code>' + name + '</code> yet — assign it with <code>' + name + ' &lt;- …</code> and run that line.' };
    if (!isVec(got)) return { ok: false, msg: '<code>' + name + '</code> is a ' + rclass(got)[0] + ', expected a vector.' };
    if (got.v.length !== exp.v.length) return { ok: false, msg: '<code>' + name + '</code> has ' + got.v.length + ' element(s), expected ' + exp.v.length + '.' };
    if (!sameVec(got, exp)) { const i = vecVals(got).findIndex((v, k) => !sameVec(takeVec(got, [k]), takeVec(exp, [k]))); return { ok: false, msg: 'Length of <code>' + name + '</code> is right (' + exp.v.length + ') ✓ but element ' + (i + 1) + ' is ' + SG.esc(asStrs(takeVec(got, [i]))[0]) + ', expected ' + SG.esc(asStrs(takeVec(exp, [i]))[0]) + '.' }; }
    return { ok: true, msg: '<code>' + name + '</code> = ' + SG.esc(showV(got)) };
  }
  /** compare data frames; o: {ordered, flexNames, exactCols} */
  function cmpDF(got, exp, o) {
    o = o || {};
    if (got === undefined || got === null) return { ok: false, msg: 'No result yet — run your pipeline so it prints a data frame.' };
    if (!isDF(got)) return { ok: false, msg: 'Your last result is a ' + SG.esc(rclass(got)[0]) + ' (' + SG.esc(formatValue(got).split('\n')[0].slice(0, 60)) + '), but a data frame / tibble with ' + exp.nrow + ' rows × ' + exp.names.length + ' columns is expected.' };
    const notes = [];
    const rowsOk = got.nrow === exp.nrow;
    if (!rowsOk) {
      let why = got.nrow === 234 && exp.nrow < 234 ? ' — that is all of <code>mpg</code>: did the filter/slice/summarise run?' : '';
      if (exp.nrow < 30 && got.nrow > exp.nrow && got.nrow - exp.nrow <= 3 && o.ordered) why = ' — ties? <code>slice_max()</code> keeps ties; <code>arrange(desc()) %&gt;% slice_head(n = …)</code> does not';
      return { ok: false, msg: 'You have <b>' + got.nrow + '</b> rows, expected <b>' + exp.nrow + '</b>' + why + '.' };
    }
    notes.push(got.nrow + ' rows ✓');
    const map = {}; const missing = [];
    exp.names.forEach((n, j) => {
      if (got.names.includes(n)) { map[n] = n; return; }
      if (o.flexNames) {
        const cand = got.names.find(g => !exp.names.includes(g) && !Object.values(map).includes(g) && sameMultiset(dfCol(got, g), exp.cols[j]));
        if (cand) { map[n] = cand; notes.push('your column <code>' + SG.esc(cand) + '</code> matches <code>' + n + '</code> (name is up to you)'); return; }
      }
      missing.push(n);
    });
    if (missing.length) return { ok: false, msg: notes.join(', ') + ' but column' + (missing.length > 1 ? 's ' : ' ') + missing.map(m => '<code>' + m + '</code>').join(', ') + (missing.length > 1 ? ' are' : ' is') + ' missing' + (o.flexNames ? ' (or holds different values)' : '') + '.' };
    const extra = got.names.filter(g => !Object.values(map).includes(g));
    if (extra.length && o.exactCols) return { ok: false, msg: notes.join(', ') + ', all needed columns present ✓ but there are extra columns: ' + extra.map(m => '<code>' + SG.esc(m) + '</code>').join(', ') + ' — keep only the requested ones.' };
    // values
    const key = (df, i, cols) => cols.map(c => { const v = dfCol(df, c); const x = v.levels ? asStrs(takeVec(v, [i]))[0] : v.v[i]; return typeof x === 'number' ? (Math.round(x * 1e6) / 1e6).toString() : String(x); }).join('\u0001');
    const ec = exp.names, gc = exp.names.map(n => map[n]);
    if (o.ordered) {
      for (let i = 0; i < exp.nrow; i++) if (key(got, i, gc) !== key(exp, i, ec)) {
        const bad = exp.names.find((n, j) => key(got, i, [gc[j]]) !== key(exp, i, [n]));
        const sameSet = multisetRows(got, gc) === multisetRows(exp, ec);
        return { ok: false, msg: notes.join(', ') + ', columns ✓ but ' + (sameSet ? 'the <b>row order</b> differs (row ' + (i + 1) + ') — check your <code>arrange()</code> / <code>desc()</code>.' : 'row ' + (i + 1) + ', column <code>' + bad + '</code> is ' + SG.esc(asStrs(takeVec(dfCol(got, map[bad]), [i]))[0]) + ', expected ' + SG.esc(asStrs(takeVec(dfCol(exp, bad), [i]))[0]) + '.') };
      }
    } else if (multisetRows(got, gc) !== multisetRows(exp, ec)) {
      const bad = exp.names.find((n, j) => !sameMultiset(dfCol(got, gc[j]), exp.cols[j]));
      return { ok: false, msg: notes.join(', ') + ', columns ✓ but the values ' + (bad ? 'in column <code>' + bad + '</code> ' : '') + 'differ from the expected result — are the right rows selected?' };
    }
    return { ok: true, msg: notes.join(', ') + ', ' + exp.names.length + ' column' + (exp.names.length > 1 ? 's' : '') + ' ✓, values ✓' + (o.ordered ? ', order ✓' : '') + (extra.length ? ' (extra columns ignored: ' + extra.map(SG.esc).join(', ') + ')' : '') + '.' };
  }
  function multisetRows(df, cols) { const ks = []; for (let i = 0; i < df.nrow; i++) ks.push(cols.map(c => { const v = dfCol(df, c); const x = v.levels ? asStrs(takeVec(v, [i]))[0] : v.v[i]; return typeof x === 'number' ? (Math.round(x * 1e6) / 1e6).toString() : String(x); }).join('\u0001')); return ks.sort().join('\u0002'); }
  function sameMultiset(a, b) { const f = v => (v.levels ? asStrs(v) : v.v).map(x => typeof x === 'number' ? (Math.round(x * 1e6) / 1e6).toString() : String(x)).sort().join('|'); return isVec(a) && isVec(b) && f(a) === f(b); }
  /** df exercise check: look at last value first, then every data frame in the environment */
  function dfCheck(o) {
    return function (env, last, code) {
      const exp = runSolution(this).last;
      const first = cmpDF(last, exp, o);
      if (first.ok) return first;
      for (const n of env.vars()) { const v = env.get(n); if (isDF(v)) { const r = cmpDF(v, exp, o); if (r.ok) return { ok: true, msg: 'Variable <code>' + SG.esc(n) + '</code>: ' + r.msg }; } }
      return first;
    };
  }
  function varsCheck(names, extra) {
    return function (env, last, code) {
      const sol = runSolution(this).S; const msgs = [];
      for (const n of names) { const r = cmpVecMsg(n, env.get(n), sol.global.vars.get(n)); if (!r.ok) return r; msgs.push(r.msg); }
      if (extra) { const r = extra(env, last, code); if (!r.ok) return { ok: false, msg: msgs.map(m => m + ' ✓').join('<br>') + (msgs.length ? '<br>' : '') + r.msg }; msgs.push(r.msg); }
      return { ok: true, msg: msgs.join(' ✓<br>') + ' ✓' };
    };
  }
  function ggCheck(req) {
    return function (env, last) {
      const gg = last && last.t === 'gg' ? last : env.S.lastPlot;
      if (!gg) return { ok: false, msg: 'No plot yet — print a <code>ggplot()</code> object (run the whole <code>ggplot(...) + geom_...()</code> chain).' };
      const aes = (L, k) => { const m = Object.assign({}, gg.aes, L ? L.aes : {}); return m[k] ? deparse(m[k]) : null; };
      const got = [];
      for (const r of req) {
        const L = gg.layers.find(l => r.geom.includes(l.geom));
        if (!L) return { ok: false, msg: (got.length ? got.join(', ') + ' ✓ but ' : '') + 'no <code>geom_' + r.geom[0] + '()</code> layer — add it with <code>+ geom_' + r.geom[0] + '()</code>.' };
        got.push('geom_' + L.geom + '()');
        for (const k of Object.keys(r.aes || {})) {
          const a = aes(L, k); if (a !== r.aes[k]) return { ok: false, msg: got.join(', ') + ' ✓ but aesthetic <code>' + k + '</code> is ' + (a ? '<code>' + SG.esc(a) + '</code>' : 'not mapped') + ' — expected <code>aes(' + k + ' = ' + r.aes[k] + ')</code>.' };
          got.push(k + ' = ' + a);
        }
        if (r.param) { const [p, v] = r.param; const pv = L.params[p] ? scalarStr(L.params[p]) : null; if (pv !== v) return { ok: false, msg: got.join(', ') + ' ✓ but <code>geom_' + L.geom + '()</code> needs <code>' + p + ' = "' + v + '"</code>.' }; got.push(p + ' = "' + v + '"'); }
      }
      return { ok: true, msg: got.join(', ') + ' ✓' };
    };
  }
  const plainCode = s => s;
  const EXERCISES = [
    { id: 't00a', title: 'Tut 00 (a): load & look at mpg', prompt: '<p><b>Tutorial 00 (a).</b> Load the <code>mpg</code> dataset (it ships with <code>ggplot2</code>, part of the tidyverse), have a first look at it, and use the help documentation to understand it.</p><p>Checked: tidyverse (or dplyr/ggplot2) loaded, a look at <code>mpg</code> (<code>head()</code>, <code>glimpse()</code>, <code>View()</code> …), and its help page opened.</p>',
      starter: '# (a) Load the tidyverse, look at mpg, open its help page\n\n', hints: ['<code>library(tidyverse)</code> loads dplyr + ggplot2 (and with it, <code>mpg</code>).', '<code>mpg %>% head()</code> prints the first 6 rows; <code>glimpse(mpg)</code> shows every column with its type.', '<code>?mpg</code> or <code>help(mpg)</code> opens the documentation in the Help pane.'],
      solution: 'library(tidyverse)\n\nmpg %>% head()\n\n?mpg\n',
      check(env, last) {
        const f = env.flags; const lib = f.libs.has('dplyr') || f.libs.has('ggplot2'); const helped = f.help.has('mpg');
        const looked = f.viewed.has('mpg') || f.lookedMpg || (isDF(last) && last.names[0] === 'manufacturer');
        const parts = [(lib ? '✓' : '✗') + ' package loaded', (looked ? '✓' : '✗') + ' looked at mpg', (helped ? '✓' : '✗') + ' help page opened'];
        if (lib && helped && (looked || f.lookedMpg)) return { ok: true, msg: parts.join(' · ') };
        return { ok: false, msg: parts.join(' · ') + (!lib ? ' — start with <code>library(tidyverse)</code>.' : !looked ? ' — print something like <code>mpg %&gt;% head()</code>.' : ' — try <code>?mpg</code>.') };
      } },
    { id: 't00b', title: 'Tut 00 (b): all Audi cars', prompt: '<p><b>Tutorial 00 (b).</b> Find all cars manufactured by Audi.</p>', starter: 'mpg %>%\n  filter(___)\n', hints: ['Keep rows with <code>filter()</code>.', 'Compare with <code>==</code> and a quoted, lower-case string: <code>manufacturer == "audi"</code>.'], solution: 'mpg %>%\n  filter(manufacturer == "audi")\n', expect: { kind: 'df' } },
    { id: 't00c', title: 'Tut 00 (c): big engine, good highway mpg', prompt: '<p><b>Tutorial 00 (c).</b> Find all cars with an engine size (<code>displ</code>) greater than 3 and highway fuel economy (<code>hwy</code>) of at least 25.</p>', starter: 'mpg %>%\n  filter(displ > ___, ___)\n', hints: ['Several conditions separated by commas in <code>filter()</code> are combined with AND.', '"at least 25" means <code>&gt;= 25</code>.'], solution: 'mpg %>%\n  filter(displ > 3, hwy >= 25)\n', expect: { kind: 'df' } },
    { id: 't00d', title: 'Tut 00 (d): top 10 highway mpg', prompt: '<p><b>Tutorial 00 (d).</b> Find the 10 cars with the highest highway fuel economy. <em>Hint: <code>arrange()</code> and <code>slice_head()</code> may be helpful.</em></p>', starter: 'mpg %>%\n  arrange(___) %>%\n  slice_head(n = ___)\n', hints: ['Sort descending with <code>arrange(desc(hwy))</code>.', '<code>slice_head(n = 10)</code> — the <code>n =</code> must be named.'], solution: 'mpg %>%\n  arrange(desc(hwy)) %>%\n  slice_head(n = 10)\n', expect: { kind: 'df', ordered: true } },
    { id: 't00e', title: 'Tut 00 (e): avg_mpg + select', prompt: '<p><b>Tutorial 00 (e).</b> Create a new variable <code>avg_mpg</code>, the average of city and highway fuel economy. Select only <code>manufacturer</code>, <code>model</code>, <code>cty</code>, <code>hwy</code>, and <code>avg_mpg</code>.</p>', starter: 'mpg %>%\n  mutate(avg_mpg = ___) %>%\n  select(___)\n', hints: ['Average of two columns: <code>(cty + hwy) / 2</code> — mind the parentheses!', '<code>select(manufacturer, model, cty, hwy, avg_mpg)</code>.'], solution: 'mpg %>%\n  mutate(avg_mpg = (cty + hwy) / 2) %>%\n  select(manufacturer, model, cty, hwy, avg_mpg)\n', expect: { kind: 'df', exactCols: true } },
    { id: 't00f', title: 'Tut 00 (f): mean hwy per manufacturer', prompt: '<p><b>Tutorial 00 (f).</b> Calculate the average highway fuel economy for each manufacturer. Sort the results in descending order of average fuel economy.</p>', starter: 'mpg %>%\n  group_by(___) %>%\n  summarise(avg_hwy = ___) %>%\n  arrange(___)\n', hints: ['<code>group_by(manufacturer)</code> then <code>summarise(avg_hwy = mean(hwy))</code>.', 'Sort the <em>summary</em> column: <code>arrange(desc(avg_hwy))</code>.'], solution: 'mpg %>%\n  group_by(manufacturer) %>%\n  summarise(avg_hwy = mean(hwy)) %>%\n  arrange(desc(avg_hwy))\n', expect: { kind: 'df', ordered: true, flexNames: true, exactCols: true } },
    { id: 't00g', title: 'Tut 00 (g): cars & mean cty per class', prompt: '<p><b>Tutorial 00 (g).</b> Calculate the number of cars and the average city fuel economy for each vehicle class. Store it as <code>class_summary</code> and print it.</p>', starter: 'class_summary <- mpg %>%\n  group_by(class) %>%\n  summarise(\n    n_cars = ___,\n    avg_cty = ___\n  )\n\nclass_summary\n', hints: ['<code>n()</code> counts rows in each group (no argument!).', '<code>avg_cty = mean(cty)</code>.'], solution: 'class_summary <- mpg %>%\n  group_by(class) %>%\n  summarise(\n    n_cars = n(),\n    avg_cty = mean(cty)\n  )\n\nclass_summary\n', expect: { kind: 'df', flexNames: true, exactCols: true } },
    { id: 'r1', title: 'Drill: vectors & indexing', prompt: '<p>Given <code>v &lt;- seq(10, 100, by = 10)</code>: store all elements <b>≤ 50</b> in <code>small</code> (logical indexing) and the <b>4th</b> element in <code>fourth</code>. Remember: R counts from 1.</p>', starter: 'v <- seq(10, 100, by = 10)\nv\n\nsmall <- ___\nfourth <- ___\n', hints: ['Logical indexing: <code>v[v &lt;= 50]</code>.', 'Positional: <code>v[4]</code> (not 3 — R is 1-based).'], solution: 'v <- seq(10, 100, by = 10)\nv\n\nsmall <- v[v <= 50]\nfourth <- v[4]\n', expect: { kind: 'vars', vars: ['v', 'small', 'fourth'] } },
    { id: 'r2', title: 'Drill: sequence 1, 3, 9, 27, … (Q1)', prompt: '<p><b>Quick exercise Q1.</b> Create the sequence 1, 3, 9, 27, … with a total of 30 elements as <code>sol</code>. What is the 30th element?</p>', starter: 'sol <- ___\nsol[30]\n', hints: ['Each element is a power of 3: 3<sup>0</sup>, 3<sup>1</sup>, …', '<code>3^(0:29)</code> — vectorised, no loop needed.'], solution: 'sol <- 3^(0:29)\nsol[30]\n', expect: { kind: 'vars', vars: ['sol'] } },
    { id: 'r3', title: 'Drill: factors & level order', prompt: '<p>Make <code>sizes</code> a <b>factor</b> of the given values whose levels are in the natural order <code>"small", "medium", "large"</code> (not alphabetical), then count with <code>table(sizes)</code>.</p>', starter: 'sizes <- factor(c("small", "large", "medium", "small", "large", "small"))\nlevels(sizes)   # alphabetical! fix the order\ntable(sizes)\n', hints: ['<code>factor()</code> has a <code>levels =</code> argument.', '<code>factor(c(...), levels = c("small", "medium", "large"))</code>.'], solution: 'sizes <- factor(c("small", "large", "medium", "small", "large", "small"),\n                levels = c("small", "medium", "large"))\nlevels(sizes)\ntable(sizes)\n',
      check(env) { const s = env.get('sizes'); if (!s) return { ok: false, msg: 'No variable <code>sizes</code> yet.' }; if (!isFactor(s)) return { ok: false, msg: '<code>sizes</code> is ' + rclass(s)[0] + ', not a factor — wrap the values in <code>factor()</code>.' }; const want = ['small', 'medium', 'large']; if (s.levels.join() !== want.join()) return { ok: false, msg: '<code>sizes</code> is a factor ✓ but its levels are <code>' + s.levels.join(', ') + '</code> — expected <code>small, medium, large</code>. Use <code>levels = </code>.' }; if (asStrs(s).join() !== 'small,large,medium,small,large,small') return { ok: false, msg: 'Levels ✓ but the values changed — keep the six original values.' }; return { ok: true, msg: 'factor with levels small < medium < large ✓, table() counts 3 / 1 / 2 ✓' }; } },
    { id: 'r4', title: 'Drill: data frame + row filter (Q2)', prompt: '<p><b>Quick exercise Q2.</b> Create a data frame <code>df</code> with columns <code>id</code> (1 to 5), <code>group</code> (<code>"A"</code> three times, then <code>"B"</code> twice) and <code>score</code> (10, 20, 30, 40, 50). Then extract the rows where <code>group == "A"</code> (base-R indexing).</p>', starter: 'df <- data.frame(\n  id = ___,\n  group = ___,\n  score = ___\n)\ndf[___, ]\n', hints: ['<code>c(rep("A", 3), rep("B", 2))</code> and <code>seq(10, 50, by = 10)</code>.', 'Rows first, columns second: <code>df[df$group == "A", ]</code> — note the comma.'], solution: 'df <- data.frame(\n  id = 1:5,\n  group = c(rep("A", 3), rep("B", 2)),\n  score = seq(10, 50, by = 10)\n)\ndf[df$group == "A", ]\n', expect: { kind: 'df' },
      check(env, last) { const d = env.get('df'); if (!isDF(d)) return { ok: false, msg: 'No data frame <code>df</code> yet.' }; const exp = runSolution(this).S.global.vars.get('df'); const r1 = cmpDF(d, exp, { exactCols: true }); if (!r1.ok) return { ok: false, msg: '<code>df</code>: ' + r1.msg }; const r2 = cmpDF(last, runSolution(this).last, { ordered: true }); return r2.ok ? { ok: true, msg: '<code>df</code> ✓ (5 × 3); filtered result: ' + r2.msg } : { ok: false, msg: '<code>df</code> ✓ — now the filtered rows: ' + r2.msg }; } },
    { id: 'r5', title: 'Drill: write a function', prompt: '<p>Write <code>sum_of_squares(x)</code> that returns the sum of the squared elements of a numeric vector, e.g. <code>sum_of_squares(c(3, 4))</code> → 25. It is tested on several inputs.</p>', starter: 'sum_of_squares <- function(x) {\n  # return the sum of the squared elements\n}\n\nsum_of_squares(c(3, 4))\n', hints: ['Arithmetic is vectorised: <code>x^2</code> (or <code>x ** 2</code>) squares every element.', '<code>return(sum(x^2))</code> — or just <code>sum(x^2)</code> as the last line.'], solution: 'sum_of_squares <- function(x) {\n  return(sum(x ** 2))\n}\n\nsum_of_squares(c(3, 4))\n',
      check(env) { const f = env.get('sum_of_squares'); if (!f || f.t !== 'closure') return { ok: false, msg: 'No function <code>sum_of_squares</code> defined yet — run the <code>function(x) {…}</code> block.' }; const tests = [[[3, 4], 25], [[1, 2, 3], 14], [[-2], 4], [[0.5, 1.5], 2.5]]; for (const [inp, want] of tests) { let r; try { r = env.call('sum_of_squares', [dbl(inp)]); } catch (e) { return { ok: false, msg: 'sum_of_squares(c(' + inp.join(', ') + ')) gives an error: ' + SG.esc(e.message) }; } const g = r && isVec(r) && r.v.length === 1 ? asNums(r)[0] : null; if (!near(g, want)) return { ok: false, msg: 'sum_of_squares(c(' + inp.join(', ') + ')) returned ' + SG.esc(r ? formatValue(r) : 'NULL') + ', expected ' + want + '.' }; } return { ok: true, msg: 'passes 4 test inputs (c(3,4) → 25, 1:3 → 14, −2 → 4, c(0.5,1.5) → 2.5) ✓' }; } },
    { id: 'r6', title: 'Drill: for loop (Fibonacci)', prompt: '<p>Use a <code>for</code> loop to fill <code>fib</code> with the first 10 Fibonacci numbers (1, 1, 2, 3, 5, …): each element is the sum of the two before it.</p>', starter: 'fib <- numeric(10)\nfib[1] <- 1\nfib[2] <- 1\nfor (i in 3:10) {\n  # fib[i] <- ___\n}\nfib\n', hints: ['Inside the loop, refer to earlier elements with <code>fib[i - 1]</code> and <code>fib[i - 2]</code>.', '<code>fib[i] &lt;- fib[i - 1] + fib[i - 2]</code>'], solution: 'fib <- numeric(10)\nfib[1] <- 1\nfib[2] <- 1\nfor (i in 3:10) {\n  fib[i] <- fib[i - 1] + fib[i - 2]\n}\nfib\n', expect: { kind: 'vars', vars: ['fib'] } },
    { id: 'r7', title: 'Drill: if / else and ifelse()', prompt: '<p>Write <code>grade(score)</code> that returns <code>"pass"</code> if <code>score &gt;= 50</code>, otherwise <code>"fail"</code> (use <code>if</code>/<code>else</code>). Then grade the whole vector <code>scores</code> at once with the vectorised <code>ifelse()</code> and store it in <code>results</code>.</p>', starter: 'scores <- c(35, 50, 72, 49, 90)\n\ngrade <- function(score) {\n  if (___) {\n    ___\n  } else {\n    ___\n  }\n}\n\nresults <- ___\nresults\n', hints: ['<code>if (score &gt;= 50) { "pass" } else { "fail" }</code> — the value of the last expression is returned.', '<code>if</code> handles ONE value; for a vector use <code>ifelse(scores &gt;= 50, "pass", "fail")</code>.'], solution: 'scores <- c(35, 50, 72, 49, 90)\n\ngrade <- function(score) {\n  if (score >= 50) {\n    "pass"\n  } else {\n    "fail"\n  }\n}\n\nresults <- ifelse(scores >= 50, "pass", "fail")\nresults\n',
      check(env) { const f = env.get('grade'); if (!f || f.t !== 'closure') return { ok: false, msg: 'Define the function <code>grade</code> first.' }; for (const [s, w] of [[50, 'pass'], [49, 'fail'], [90, 'pass'], [0, 'fail']]) { let r; try { r = env.call('grade', [dbl([s])]); } catch (e) { return { ok: false, msg: 'grade(' + s + ') errors: ' + SG.esc(e.message) }; } if (!r || scalarStr(r) !== w) return { ok: false, msg: 'grade(' + s + ') returned ' + SG.esc(r ? formatValue(r) : 'NULL') + ', expected "' + w + '". (Boundary: 50 passes.)' }; } const r = cmpVecMsg('results', env.get('results'), chr(['fail', 'pass', 'pass', 'fail', 'pass'])); return r.ok ? { ok: true, msg: 'grade() ✓ on 4 inputs; ' + r.msg + ' ✓' } : { ok: false, msg: 'grade() ✓ — ' + r.msg }; } },
    { id: 'r8', title: 'Drill: group_by + summarize (mtcars)', prompt: '<p>From the slides: for each number of cylinders <code>cyl</code> in <code>mtcars</code>, compute the number of cars (<code>no.of.cars</code>), the mean horsepower (<code>avg.hp</code>) and the minimum weight (<code>min.wt</code>). Ungroup at the end.</p>', starter: 'mtcars %>%\n  group_by(___) %>%\n  summarize(\n    no.of.cars = ___,\n    avg.hp = ___,\n    min.wt = ___\n  ) %>%\n  ungroup()\n', hints: ['Group by <code>cyl</code>.', '<code>n()</code>, <code>mean(hp)</code>, <code>min(wt)</code>.'], solution: 'mtcars %>%\n  as_tibble() %>%\n  group_by(cyl) %>%\n  summarize(\n    no.of.cars = n(),\n    avg.hp = mean(hp),\n    min.wt = min(wt)\n  ) %>%\n  ungroup()\n', expect: { kind: 'df', flexNames: true, exactCols: true } },
    { id: 'r9', title: 'Drill: count() per class', prompt: '<p>How many cars of each <code>class</code> are in <code>mpg</code>? Use <code>count()</code> and sort so the most common class comes first.</p>', starter: 'mpg %>%\n  count(___)\n', hints: ['<code>count(class)</code> is a shortcut for <code>group_by(class) %&gt;% summarise(n = n())</code>.', 'Add <code>sort = TRUE</code>.'], solution: 'mpg %>%\n  count(class, sort = TRUE)\n', expect: { kind: 'df', ordered: true, flexNames: true } },
    { id: 'r10', title: 'Drill: ggplot scatter coloured by class', prompt: '<p>Draw a scatter plot of engine size <code>displ</code> (x) against highway mpg <code>hwy</code> (y), with points coloured by <code>class</code>.</p>', starter: 'ggplot(mpg, aes(x = ___, y = ___)) +\n  geom_point()\n', hints: ['Mappings go inside <code>aes()</code>: <code>aes(x = displ, y = hwy, colour = class)</code>.', 'A fixed colour (e.g. <code>geom_point(colour = "blue")</code>) goes OUTSIDE aes; a mapped variable goes INSIDE.'], solution: 'ggplot(mpg, aes(x = displ, y = hwy, colour = class)) +\n  geom_point()\n', check: ggCheck([{ geom: ['point', 'jitter'], aes: { x: 'displ', y: 'hwy', colour: 'class' } }]) },
    { id: 'r11', title: 'Drill: boxplot of hwy by class', prompt: '<p>Compare the distribution of <code>hwy</code> across vehicle <code>class</code>es with a <b>boxplot</b>, and give it axis labels with <code>labs()</code>.</p>', starter: 'ggplot(mpg, aes(x = class, y = hwy)) +\n  geom_point()\n', hints: ['Swap the geom: <code>geom_boxplot()</code>.', 'Add <code>+ labs(x = "Vehicle class", y = "Highway mpg")</code>.'], solution: 'ggplot(mpg, aes(x = class, y = hwy)) +\n  geom_boxplot() +\n  labs(x = "Vehicle class", y = "Highway mpg")\n',
      check(env, last) { const r = ggCheck([{ geom: ['boxplot'], aes: { x: 'class', y: 'hwy' } }])(env, last); if (!r.ok) return r; const gg = last && last.t === 'gg' ? last : env.S.lastPlot; if (!gg.labs.x || !gg.labs.y) return { ok: false, msg: r.msg + ' but add axis labels with <code>labs(x = …, y = …)</code>.' }; return { ok: true, msg: r.msg + ', labs ✓' }; } },
    { id: 'r12', title: 'Drill: facets + lm trend line', prompt: '<p>Plot <code>hwy</code> against <code>displ</code> with points, add a straight linear trend line (<code>geom_smooth(method = "lm")</code>) and split into one panel per drive train <code>drv</code> with <code>facet_wrap()</code>.</p>', starter: 'ggplot(mpg, aes(x = displ, y = hwy)) +\n  geom_point()\n', hints: ['Layers stack with <code>+</code>: <code>+ geom_smooth(method = "lm")</code>.', 'Facets take a formula: <code>+ facet_wrap(~drv)</code>.'], solution: 'ggplot(mpg, aes(x = displ, y = hwy)) +\n  geom_point() +\n  geom_smooth(method = "lm") +\n  facet_wrap(~drv)\n',
      check(env, last) { const r = ggCheck([{ geom: ['point', 'jitter'], aes: { x: 'displ', y: 'hwy' } }, { geom: ['smooth'], param: ['method', 'lm'] }])(env, last); if (!r.ok) return r; const gg = last && last.t === 'gg' ? last : env.S.lastPlot; if (!gg.facet || gg.facet.type !== 'wrap' || gg.facet.vars.join() !== 'drv') return { ok: false, msg: r.msg + ' but no <code>facet_wrap(~drv)</code> yet.' }; return { ok: true, msg: r.msg + ', facet_wrap(~drv) ✓ (3 panels: 4, f, r)' }; } }
  ];
  function prepareExercise(ex) {
    if (!ex.check) {
      const e = ex.expect || { kind: 'df' };
      ex.check = e.kind === 'vars' ? varsCheck(e.vars) : dfCheck(e);
    }
    const c = ex.check; ex.check = function (env, last, code) { return c.call(ex, env, last, code); };
    ex.hints = ex.hints || [];
    return ex;
  }
  EXERCISES.forEach(prepareExercise);
  const EX_BY_ID = {}; EXERCISES.forEach(e => { EX_BY_ID[e.id] = e; });
  void plainCode;

  SG.rlab = {
    mount,
    exercises: EXERCISES,
    /* exposed for tests / other modules (not globals) */
    _internals: { parse, tokenize, makeSession, formatValue, renderGG, checkEnv, cmpDF, runSolution, MPG_DF, MTCARS_DF, stmtAt, isDF }
  };
})();
