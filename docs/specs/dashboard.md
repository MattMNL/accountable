# Dashboard

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 14. What recent activity shows.** The dashboard lists the 10 newest logged activities, stage changes and status changes, by when they were recorded. New records aren't listed.
- **Detail 21. The funnel** is a conversion funnel. It follows the deals added in the last 12 months through the stages (DASH-5), because the open value in each stage today is already on the pipeline visual (DASH-4).

## Requirements

- **DASH-1** Four figures at the top:
  - **Open pipeline:** the total value of open deals, and their count
  - **Expected revenue:** of the open deals
  - **Won this month:** the value won this month and the number of deals, and how that compares with last month (Decision 20)
  - **Follow-ups:** the number overdue, and the number due in the next 7 days
- **DASH-2** A line chart of revenue won per month, over the last 12 months. A won deal counts in the month of its close date.
- **DASH-3** A bar chart of the number of deals won per month, over the same 12 months.
- **DASH-4** A visual of the open pipeline: the value, count and expected revenue in each open stage.
- **DASH-5** A funnel. It counts the deals added in the last 12 months and shows the value that reached each stage from New to Won, with the percentage that carried on from one stage to the next.
  - A deal counts as reaching every stage up to the furthest one it got to. A deal that reached Proposal and was then lost counts at New, Qualified and Proposal.
- **DASH-6** Recent activity: the 10 newest logged activities, stage changes and status changes, each with when it was recorded and a link to its record.
- **DASH-7** Follow-ups: every follow-up that isn't done and is overdue or due in the next 7 days, soonest first, overdue ones marked as overdue. Each one shows its type, its description, its record and its due date, and can be marked done (Decision 8).
- **DASH-8** The figures match the data and are up to date whenever the dashboard is opened. A chart can also be shown as a table.

## Business rules

- **BR-7, the dashboard.**
  - **Open:** stages New to Negotiation.
  - **Expected revenue:** the sum of value × probability ÷ 100, rounded half up to whole dollars, worked out the same way by the server and the board (Decision 16).
  - **Months:** calendar months in Amsterdam's time (detail 6). A month with nothing won shows as zero, not as a gap.
  - **Funnel:** the deals whose `created_at` falls in the last 12 months. Each stage's value is the sum of the values of the deals whose `furthest_stage` is at that stage or beyond it.

## Decisions

- **Decision 8. Marking a follow-up done on the dashboard** leaves it in the list, struck through, with its button now reading "Undo", until the dashboard is next opened. The figures update at once (detail 12).
- **Decision 10. Charts.** The revenue line and the deals won bars use Recharts, with its accessibility layer. The bullet bars and the funnel are small React components in HTML and SVG. Their shapes are simple, and Recharts' own funnel draws trapezoids, not Mockup C's centred bars and bands. What Recharts draws loads on its own, after the rest of the dashboard (Decision 45).
- **Decision 20. Won this month's comparison** reads "Up 14% on November" or "Down 12% on November", and "Same as November" when the two months are equal. When nothing was won last month, it reads "Nothing won in November".

## Screens

- **Dashboard,** as in Mockup C:
  1. A header: today's date in Instrument Serif, above "Dashboard".
  2. A Midnight hero panel across all 12 columns, with 16 px corners:
     - the four figures (DASH-1) in a row, in Sea Mist with their labels in `--ink-on-dark-muted`; "Up 14%" is in Sea Green with an arrow
     - a faint rule, then revenue won: its title, headline figure, summary and "Show as table" on the left (240 px), and the line chart on the right, a Sea Green line with a 14% wash
  3. Follow-ups (7 columns) beside Open pipeline by stage (5 columns).
     - Each follow-up has a date block (on the Raspberry tint when overdue, the Sea Green tint when due today and the page colour otherwise), its description, its type, record and organization, which wrap when they're long, an Overdue or Today pill and a "Mark done" button. A long list scrolls inside its panel.
     - Open pipeline by stage has a bullet bar for each stage: the value in the stage's colour on a page-coloured track, with a thin Midnight bar inside it for the expected revenue, and a legend for the two. Each row also shows the stage's name, count, value and expected revenue. A footer gives the number of late deals and links to the pipeline.
  4. Deals won (bar chart, 5 columns, bars in `--primary-text`) beside the funnel (7 columns: centred bars in the stage colours, joined by bands that say what share carried on, with the stage on the left and the value on the right).
  5. Recent activity across all 12 columns, in two columns of five. Stage changes show the stages' markers.

  Each chart panel has:
  - a title that names the measure and the period, such as "Revenue won, last 12 months"
  - a headline figure
  - the chart itself
  - a "Show as table" button

  The revenue and deals won charts are drawn a moment after the rest of their panel, in a space kept for them, so nothing moves. If that takes more than 300 ms, the space has a grey shape. If the drawing can't be loaded, as in a tab left open since before a release, it says "Couldn't load the chart. Refresh this page, or show it as a table.", and "Show as table" still works. The page never refreshes by itself, because that could lose what someone is typing.

  Charts have 2 px lines, 4 px rounded bar ends, quiet grid lines, a tooltip on hover, a tap and keyboard focus, and no legend for a single series.

  **On a tablet** the panels keep this order, one under another across the full width:
  - The hero's four figures are two by two, and revenue won has its title, figure, summary and button above its chart.
  - Follow-ups shows its whole list, and the page scrolls rather than the panel.
  - Recent activity keeps its two columns of five.

  **On a phone** it's the same, apart from this:
  - Held upright, the four figures are one under another, because a figure in the millions is wider than half the screen. Turned, they're two by two.
  - Held upright, the charts name every third month, counted back from this one, and the revenue line's last value sits above its point rather than beside it. The tooltip and the table still give every month. With text at 200% they name every sixth.
  - In the funnel and in Open pipeline by stage, each stage's name and figures sit above its bar, so the bar has the full width. With text at 200%, the figures are under the name.
  - "Mark done" is under its follow-up's text, in line with it, or with text at 200% in line with the date block.
  - Recent activity is one column of ten. Held upright, when each entry was recorded is under its text.
  - Held upright, each chart's "Show as table" is under its summary, as in the hero, so its title has the full width.

## Accessibility design

- **Charts:** Recharts' accessibility layer lets the keyboard step through the points, and a tap shows the nearest one. Each chart has a one-line summary, such as "Revenue won rose from $62,000 in January to $118,000 in December", and a table view.
