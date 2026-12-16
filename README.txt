Sunday liturgy builder (The Mission Cincinnati)

index.html            The page layout and styles
app.js                Form behavior (dates, auto-fill, downloads, whole-year zip)
liturgy.js            The liturgy itself: every line of the Word document, the calendar, and the mic color codes
data/collects.js      Sunday, seasonal and Holy Day collects from the 2019 Book of Common Prayer
data/lectionary.js    Sunday and Holy Day readings (Years A, B, C) from the 2019 Book of Common Prayer
data/offertory.js     Offertory sentences from the 2019 Book of Common Prayer
data/prayers.js       Occasional prayers and collects for special days from the 2019 Book of Common Prayer

To change the wording of the liturgy, edit liturgy.js.
To update the site, upload the changed file to the GitHub repository; the site refreshes in a minute or two.
After changing any file, also change the ?v= number on the script lines near the bottom of index.html
(for example ?v=20261216b to ?v=20270105) and upload index.html too, so browsers fetch the new copy instead of an old saved one.
