namespace ExpenseTracker.Infrastructure.Ai
{
    /// <summary>
    /// Any OpenAI-compatible chat API. Free options:
    ///   Groq:   BaseUrl https://api.groq.com/openai/v1, Model llama-3.3-70b-versatile (free key at console.groq.com)
    ///   Gemini: BaseUrl https://generativelanguage.googleapis.com/v1beta/openai, Model gemini-2.0-flash (free key at aistudio.google.com)
    ///   Ollama: BaseUrl http://localhost:11434/v1, Model llama3.2 (runs on your machine, no key)
    /// With no ApiKey (and not a local URL) the AI is off and the rule-based parser is used.
    /// </summary>
    public sealed class AiOptions
    {
        public const string SectionName = "Ai";

        public string BaseUrl { get; init; } = "https://api.groq.com/openai/v1";

        public string Model { get; init; } = "llama-3.3-70b-versatile";

        /// <summary>A secret: user-secrets in development, env Ai__ApiKey in production.</summary>
        public string ApiKey { get; init; } = string.Empty;

        public int TimeoutSeconds { get; init; } = 10;

        public bool IsLocal =>
            Uri.TryCreate(BaseUrl, UriKind.Absolute, out var uri) && uri.IsLoopback;

        public bool IsEnabled =>
            !string.IsNullOrWhiteSpace(BaseUrl) &&
            !string.IsNullOrWhiteSpace(Model) &&
            (!string.IsNullOrWhiteSpace(ApiKey) || IsLocal);
    }
}
