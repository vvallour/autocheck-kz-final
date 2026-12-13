# AutoCheck KZ — VIN search

This static student project uses the official NHTSA vPIC API. No account or API key is required. There is no backend or build step.

- API documentation: https://vpic.nhtsa.dot.gov/api/
- Official browser JavaScript examples: https://vpic.nhtsa.dot.gov/api/Home/Index/LanguageExamples
- Coverage and limitations: https://vpic.nhtsa.dot.gov/api/home/index/faq
- Official decoder: https://vpic.nhtsa.dot.gov/decoder/

Endpoint used: `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/{VIN}?format=json`, with optional `modelyear`.

The site sends the entered VIN and optional model year to this source only after the user submits the form. It displays available specifications and source warnings, not accident, mileage or ownership records. Missing values are labelled “Not provided”. A source response is not proof of an individual vehicle’s identity or condition. Vehicles outside the US market may have incomplete coverage. Different VINs can share specifications.

The three sample vehicle profiles and illustrations are separate fictional examples. Their photos are not returned by the API or linked to an entered VIN. See ASSETS.md.

Verification: JavaScript syntax, input validation, response parsing, HTTP/offline/timeout/cancellation handling, sample selection and late-response handling were checked with fixtures and a lightweight DOM harness. Actual external API connectivity and browser rendering could not be verified in this restricted environment. Test with internet access in the target browser before presentation.
