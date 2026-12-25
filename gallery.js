// The first photos of the gallery page. Once the owner changes the gallery in the admin panel, that list is used.
const g=(img,cat,cap)=>({img:`images/${img}.webp`,cap,cat});
module.exports=[
g('gallery-hamper','events','Presenting a Zenvera Green gift hamper'),
g('gallery-stall','events','Our stall with honey, amla products and gift hampers'),
g('gallery-fair','events','With a jar of our honey at an agriculture fair'),
g('gallery-team','events','Our team and guests at the stall'),
g('hamper-4-large','hampers','Four-jar gift hamper in a jute bag'),
g('candy-table','products','Amla candy, sweet and chatpati'),
g('murabba-table','products','Amla murabba made with desi khand'),
g('honey-table','products','Mustard and multi-flora honey'),
g('hamper-2-pair','hampers','Two-jar gift hampers with a best wishes tag'),
g('range','products','Our range of honey, bee pollen and amla products'),
g('mustard-garden','products','Mustard honey'),
g('pollen-garden','products','Bee pollen'),
g('guide-honey','guides','The goodness of honey'),
g('guide-bee-pollen','guides','The goodness of bee pollen'),
g('guide-amla-murabba','guides','The goodness of amla murabba'),
g('guide-amla-candy','guides','The goodness of amla candy'),
g('guide-honey-nut-crunch','guides','The goodness of Honey Nut Crunch'),
g('guide-beeswax-candle','guides','The goodness of a beeswax candle')];
