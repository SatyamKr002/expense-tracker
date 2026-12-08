namespace ExpenseTracker.Api.Authentication
{
    /// <summary>
    /// How the refresh-token cookie is sent. Config section "RefreshCookie".
    /// </summary>
    public sealed class RefreshCookieOptions
    {
        public const string SectionName = "RefreshCookie";

        public const string CookieName = "et_refresh";

        /// <summary>
        /// The cookie is only sent to /api/auth/*, never to the other endpoints.
        /// </summary>
        public const string CookiePath = "/api/auth";

        /// <summary>
        /// Strict when web and API share a site (localhost:5173 and localhost:5049
        /// do: ports don't count). None when they are on different domains,
        /// e.g. app.vercel.app and api.onrender.com; None requires Secure.
        /// </summary>
        public SameSiteMode SameSite { get; init; } = SameSiteMode.Strict;

        /// <summary>Send the cookie over HTTPS only. Turn off only for local HTTP.</summary>
        public bool Secure { get; init; } = true;
    }
}
