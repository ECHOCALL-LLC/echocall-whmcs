# Changelog

All notable changes to the EchoCall module for WHMCS are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the module uses [Semantic Versioning](https://semver.org/).

## [2.1.0] - 2026-12-16

Works with the EchoCall API 1.37 and later, which hub.echocall.de runs. Replace the module folder as usual; there is nothing to set up.

### Added

- A voice agent can call a number. On the Voice agents page, Call opens a page where the client enters the number, picks the number to call from (the agent's own number comes first) and fills in the fields the agent's instructions ask for, such as a name or an appointment. The page follows the call until it ends and then says how long it took or why it did not connect. Premium and special numbers cannot be called, and a call is billed by the minute like any other.

### Changed

- Start credit and credit given in the admin area are booked as goodwill credit. That is what the customer sees on EchoCall; the reason you enter stays an internal note.
- A top up paid by WHMCS invoice is booked as a balance correction with the invoice number as its reason, so EchoCall issues no second invoice for money you have already invoiced.
- The country of the client is passed on as its two letter code.
- Errors from EchoCall are shown in the language of the client for more cases, among them a balance that is too low for a call and a number that cannot be called.

### Fixed

- A top up whose booking timed out after EchoCall had already booked it was booked a second time by the next cron run. Since EchoCall API 1.31 the reason of a booking is kept apart from its description, so the module no longer found its own booking. It now reads the reason where the API keeps it and still understands older answers.
- Depending on how a product was saved, WHMCS hands the API key to the module encrypted, and EchoCall then refused the request. The module now reads the key in plain text for every request.
- Buttons that are links, such as Open in Portal, took the link colour of the theme and were hard to read on the blue button. They keep the button colours now.
- Themes that centre the product details no longer centre the text of the module.

## [2.0.0] - 2026-11-24

Rebuilt on the current EchoCall REST API v1. Existing products keep their settings.

### Added

- Client area pages for voice agents, chatbots, phone numbers, knowledge, integrations and the WordPress plugin, besides the overview.
- Light and dark look that follows the WHMCS theme, or one look forced by the new setting Display Theme.
- German, English and French, following the language of the client.
- Start credit for new customers and top ups by WHMCS invoice in EUR. A paid invoice is credited exactly once, the daily cron retries a booking that could not be made.
- Admin buttons Test Connection, Sync Status and Relink By Email, and on the service the customer id, balance, usage with revenue and margin and a field to credit the customer.
- Merge field `{$echocall_portal_url}` for product emails.
- Settings Portal Login URL, Upgrade Link, Display Theme, Start Credit and Top Up Amounts.
- The phone number of the client is passed on when the customer is created.
- Public source code on GitHub. A release ZIP that is extracted into the WHMCS root and bundles the latest WordPress plugin.

### Changed

- Requires WHMCS 8.13 LTS, 9.0 or 9.1 on PHP 8.2 to 8.4.
- Setting 5 is now called Activity Log and also notes successful provisioning steps if you like. Failures are always noted.
- The module never lifts a suspension on its own. Turn on Enable Unsuspension in WHMCS for that.
- Every client action needs a token tied to the WHMCS session and the service. Requests go over HTTPS only.

### Removed

- The folders `modules` and `templates/admin` and several old files. Replace the module folder completely when you upgrade.

## [1.0.0] - 2026-04-30

### Added

- First version.

[2.1.0]: https://github.com/ECHOCALL-LLC/echocall-whmcs/releases/tag/v2.1.0
[2.0.0]: https://github.com/ECHOCALL-LLC/echocall-whmcs/releases/tag/v2.0.0
