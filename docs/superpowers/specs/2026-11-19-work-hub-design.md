# Creator Work workspace

User direction: Combine Campaigns, Orders, Pitch Brands and Messages in one page, with these options available throughout. Preserve OgisBack's original visual identity. User delegated arrangement and implementation.

## Approach
One sidebar entry, Work, opens /creator/work. Four persistent section links use ?view=campaigns|orders|pitch|messages. The same switcher appears on campaign details, order details and message threads. Existing links redirect to the correct section; detailed URLs remain functional.

A single scrolling page mixing all records would bury messages and forms. A tabbed workspace keeps each job focused while providing access to the other three. Keep mounted panels so changing tabs preserves filters and an unfinished pitch. Guard leaving the workspace with a pitch in progress.

## Visual direction
Reuse the existing Space Grotesk/Inter typography, #F4F2F7 ground, pink #EC4899 to purple #7C3AED creator gradient, softly translucent cards and rounded controls. These user-requested brand features take precedence over generic design-skill bans. Scope changes to Work; no global redesign of other sections.

Persistent navigation shows Campaigns (discover), Orders (deliver), Pitch Brands (connect), Messages (converse). Use the real unread-message count only. Preserve existing campaign/application actions, order details and deliveries, pitching and real conversations. Improve loading/error/empty handling where panels would otherwise silently report no data. No fabricated stats or accounts in production.

## References
https://linear.app/docs/projects — persistent views inside a workspace.
https://help.fiverr.com/hc/en-us/articles/360011653458-Freelancer-dashboard-for-web-and-mobile-app — related freelance work grouped together.

## Validation
Check old URLs, all four sections, state preservation, detail navigation, message badge, mobile navigation, light/dark styles, error recovery and existing forms. Use intercepted backend fixtures for interactions; do not actually message brands, apply to campaigns, or modify orders during tests.
