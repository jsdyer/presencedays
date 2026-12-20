# Presence Days

Plan Canadian citizenship physical presence with a browser-only travel diary. Enter absences, eligible pre-PR status, other excluded periods and an application date. Print the trip list and verify the result with IRCC.

<!-- coolcode:guide -->
Load the example to see how a two-week trip and a same-day trip affect the five-year window. Departures and returns count as days in Canada when they fall inside the window. Move the application date to see earlier days age out and check the projected threshold.
<!-- /coolcode:guide -->

The [official IRCC calculator and instructions](https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-citizenship/adult-minor/how/physical-presence.html) are the reference for submitting an application. The diary counts each credited PR day in full and each authorized pre-PR day at half credit, up to 365 credits. It excludes the application day. Enter any future travel you want reflected in the projection. It estimates physical presence only. Exceptions such as some time abroad in Crown service need separate official review.

Select **Load example** to see how each trip contributes to the total. For a day trip, enter the departure date and choose **Same day**. After you calculate, each trip shows the number of full days away inside the selected window. Move the proposed application date by seven days in either direction from the estimate to see which days enter or leave the window. This updates the form and the printout.

**Undo removal** restores the most recent row removed from its section. **Clear dates** also clears this undo history. Loading the example asks before replacing filled dates.

Entries are held in memory until reload. Printing includes the trip and status dates. The shared CoolCode visit counter reports the tool ID only.

## Expand or customize

Add any number of applicable periods with the form. Review the source and update `web/model.mjs` and the matching tests if IRCC changes its rules. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. Serve `dist/` with `python3 -m http.server 8000 --directory dist`. GitHub Pages publishes builds from `main` with GitHub Actions as its source.

The offline build publishes the worked example at `/presencedays/citizenship-travel-day-example/`, with the calculation visible in the initial HTML and editable in the browser.
