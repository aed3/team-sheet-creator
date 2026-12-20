# Team Sheet Creator

> Why does Pokemon Champions not include an open team sheet option? Who knows, but until then, there's this!

This project is a web page that takes the two screenshots of a shared team in Champions, reads the info in those pictures, and makes the standard's team sheet from those pictures. You can also edit the data before creating the team sheets as the computer vision algorithms might make mistakes. It also works with pictures of a screen, but direct screenshots work best.

All the processing to create the team sheet happens direct in the browser, so none of your data is shared with any one.

I threw this together in a weekend, so I didn't get to solving the two biggest limitations:
- If the Pokemon has a nickname, its species will not be detected.
- If the Pokemon has multiple forms, that form will not be detected.
Both of those problems could be resolved from looking at the Pokemon's sprite, but that wasn't working reliably. Until that works, manually entering that data after the rest of the detection is done will work fine.

## Main To-Dos:
- [X] The `share` screen that creates a link and QR code to this web page with the team's info filled in.
- [ ] The `copy` screen that exports the data into a PokePaste format.
