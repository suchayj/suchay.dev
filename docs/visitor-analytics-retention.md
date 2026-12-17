# Visitor analytics retention

CareerOS exposes every retained `PageVisit` through authenticated, database-backed pagination. The default retention window is six calendar months; set `ANALYTICS_RETENTION_MONTHS=9` to use nine months. Other values fall back to six.

The cutoff is calculated from the cleanup run instant by subtracting calendar months in Asia/Kolkata. Page views with `visitedAt` and engagement events with `occurredAt` strictly before that cutoff are independently eligible to expire. Neither analytics model has foreign-key children, so cleanup does not alter users, authentication sessions, jobs, or companies.

Run `npm run analytics:retention:dry-run` to report the cutoff and eligible-row count without changing data. The underlying cleanup service deletes at most 500 eligible rows per explicit non-dry invocation (configurable up to 5,000), oldest first, and can be repeated until the remaining count reaches zero. No deletion command or schedule is enabled by this change.

Retention cannot restore records that were already deleted or visits that were never collected. Review the production dry-run result before authorizing any deletion or scheduler.

## Traffic and navigation

Classification is computed from retained data, never written back. **All traffic** includes every category. The default view excludes registered owner devices, release QA, self-declared bots and suspected automation, in that order. It does not prove a visitor is human. New/returning and browser history compare sessions in the same category.

Start release checks in a separate browser session with `/?utm_source=suchay_release_qa`. An exact tag on any retained view marks the whole session, even across an IST date filter; it is not an authentication signal. A subsequent session needs its own tag. Untagged QA cannot reliably be identified.

Suspected automation means an automation user agent, or a session without recorded actions on a day when one browser hit a single path at least ten times with at least two thirds of gaps between 29 and 31 minutes (IST calendar day). This can change as more evidence arrives. Geography is not evidence of automation.

Apply the additive `20261218020000_visit_navigation` migration before using the new reader/writer. Page views include refreshes. Document loads, history loads and in-site route changes count as navigations. Confirmed refreshes are separate and do not emit another résumé view event. Missing types remain unknown. Inspect and exports retain each view even when the preview groups refreshes.
