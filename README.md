# 🚀 Getting started with Strapi

Strapi comes with a full featured [Command Line Interface](https://docs.strapi.io/dev-docs/cli) (CLI) which lets you scaffold and manage your project in seconds.

### `develop`

Start your Strapi application with autoReload enabled. [Learn more](https://docs.strapi.io/dev-docs/cli#strapi-develop)

```
npm run develop
# or
yarn develop
```

### `start`

Start your Strapi application with autoReload disabled. [Learn more](https://docs.strapi.io/dev-docs/cli#strapi-start)

```
npm run start
# or
yarn start
```

### `build`

Build your admin panel. [Learn more](https://docs.strapi.io/dev-docs/cli#strapi-build)

```
npm run build
# or
yarn build
```

## ⚙️ Deployment

Strapi gives you many possible deployment options for your project including [Strapi Cloud](https://cloud.strapi.io). Browse the [deployment section of the documentation](https://docs.strapi.io/dev-docs/deployment) to find the best solution for your use case.

```
yarn strapi deploy
```

## 📚 Learn more

- [Resource center](https://strapi.io/resource-center) - Strapi resource center.
- [Strapi documentation](https://docs.strapi.io) - Official Strapi documentation.
- [Strapi tutorials](https://strapi.io/tutorials) - List of tutorials made by the core team and the community.
- [Strapi blog](https://strapi.io/blog) - Official Strapi blog containing articles made by the Strapi team and the community.
- [Changelog](https://strapi.io/changelog) - Find out about the Strapi product updates, new features and general improvements.

Feel free to check out the [Strapi GitHub repository](https://github.com/strapi/strapi). Your feedback and contributions are welcome!

## ✨ Community

- [Discord](https://discord.strapi.io) - Come chat with the Strapi community including the core team.
- [Forum](https://forum.strapi.io/) - Place to discuss, ask questions and find answers, show your Strapi project and get feedback or just talk with other Community members.
- [Awesome Strapi](https://github.com/strapi/awesome-strapi) - A curated list of awesome things related to Strapi.

---

<sub>🤫 Psst! [Strapi is hiring](https://strapi.io/careers).</sub>

## Booking terms of sale (CGV)

The form must POST `cgvAccepted: true`, `cgvVersion` and `cgvSha256` for the
currently deployed English PDF. Strapi generates the IP, UTC timestamp and
document identity itself. These attributes are private in the content API;
historical messages remain valid without retroactively assigning consent.
The REST message router exposes create only; staff access messages in the
Strapi content manager. Ensure its roles restrict access to the evidence.

**Deployment:** deploy this backend and the matching frontend in the same
release window. Old forms or versions fail closed (refresh the form).
For a future version, retain the previously accepted PDFs, add a new
versioned file, and update the version manifest in both repositories together.
Do not replace an already accepted PDF at the same filename. The English
PDF was translated from the supplied French V3 effective 2026-12-09
(source SHA-256 `1e1ce95cd5a28bb1c3c76c99db3a4a9d6b04960d3c16240f501d5ce43b965aa2`).

**IP behind a reverse proxy:** the default is to record the actual socket
peer and ignore forwarded headers. On a deployment behind a trusted ingress,
verify its IP forwarding contract (including that direct access cannot bypass
it), set `CGV_TRUST_PROXY=true`, and configure `CGV_PROXY_IP_HEADER`
(default `X-Forwarded-For`) and `CGV_PROXY_MAX_IPS_COUNT` (default 1)
to the actual number of trusted hops. Do not trust a header supplied solely
by a browser. Verify a known client IP and a spoofed forwarded header in
staging before relying on the proof in production.

**Mail:** uses the existing SMTP_HOST, SMTP_PORT (587 by default; 465 uses
implicit TLS), SMTP_USER and SMTP_PASS. A receipt acknowledging the request
(not confirming a paid booking) includes the versioned English PDF.
`confirmationEmailStatus` and `confirmationEmailSentAt` record SMTP
submission outcome, not delivery or opening. Review failures in Strapi and
arrange a resend when necessary. The staff notification is independent of
the customer receipt.
