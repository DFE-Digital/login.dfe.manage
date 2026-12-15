const path = require("path");
const ejs = require("ejs");

const viewsDir = path.resolve(__dirname, "../../../src/app/services/views");
const payloads = [
  '"><script>alert(1)</script>',
  "<img src=x onerror=alert(1)>",
  `https://x.com/?a=1&b="2"&c='3'<`,
];

describe("service config views escape stored values", () => {
  it("serviceConfig.ejs escapes URLs, clientId and redirect values", async () => {
    const [p1, p2, p3] = payloads;
    const html = await ejs.renderFile(
      path.join(viewsDir, "serviceConfig.ejs"),
      {
        flash: {},
        urls: { help: "https://help" },
        serviceId: "sid",
        csrfToken: "token",
        validationMessages: {},
        service: {
          name: "svc",
          serviceHome: p1,
          postResetUrl: p2,
          clientId: p3,
          clientSecret: p1,
          apiSecret: p2,
          redirectUris: [p1, p3],
          postLogoutRedirectUris: [p2],
          grantTypes: [],
          responseTypes: [],
        },
        authFlowType: "authorisationCodeFlow",
        userRoles: [],
      },
    );

    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&#34;&gt;&lt;script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain(
      "https://x.com/?a=1&amp;b=&#34;2&#34;&amp;c=&#39;3&#39;&lt;",
    );
    expect(html).not.toContain("&amp;amp;");
  });

  it("confirmServiceConfig.ejs escapes added and removed values", async () => {
    const html = await ejs.renderFile(
      path.join(viewsDir, "confirmServiceConfig.ejs"),
      {
        csrfToken: "token",
        urls: { help: "https://help" },
        backLink: "/back",
        cancelLink: "/cancel",
        serviceId: "sid",
        validationMessages: {},
        service: { name: "svc" },
        serviceChanges: [
          {
            title: "Redirect URL",
            description: "desc",
            addedValues: [payloads[0], payloads[2]],
            removedValues: [payloads[1]],
          },
        ],
      },
    );

    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&#34;&gt;&lt;script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain("a=1&amp;b=&#34;2&#34;");
  });
});
