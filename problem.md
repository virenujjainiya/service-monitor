# Service Usage Dashboard

Build a dashboard that visualizes the data in [service-usage.json](service-usage.json).

## High-Level Design

### Dashboard

Use Next.js, TypeScript, Tailwind CSS, and shadcn/ui. Display the following sections in order.

1. **Needs attention.** Show five cards for the records that need the most attention. Each card should flip on hover to reveal all relevant details. Highlight errors with a distinct color and a pulsing status dot.
2. **Service charts.** Use a line chart to show how error counts change for each service and help identify which services need attention. Use a pie chart to compare the share of total requests handled by each service.
3. **Usage records.** Use a client-side table to show all records through paginated loading and infinite scroll. Sort by error count in descending order by default and let users sort by any available field. Provide service and region filters, and save the filters and sort settings in `localStorage` so they persist after refresh.

### Data Validation

Analyze [service-usage.json](service-usage.json) and document the findings in [dataValidation.md](dataValidation.md).

- Validate field names, data types, and values.
- Check for case inconsistencies, duplicate records, missing data, and outliers.
- List every field and enumerate the unique values of categorical fields such as service and region.

### API

- Organize the API into layers and use the data validation findings when handling the source records.
- Expose `GET /get/services` to retrieve records from [service-usage.json](service-usage.json).
- Support pagination and filtering by date, service, and region.
- Configure a single command in `package.json` to run the dashboard and API together.
