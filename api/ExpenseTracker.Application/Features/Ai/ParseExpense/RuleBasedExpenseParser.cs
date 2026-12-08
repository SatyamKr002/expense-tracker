using ExpenseTracker.Application.Abstractions.Ai;
using System.Globalization;
using System.Text.RegularExpressions;

namespace ExpenseTracker.Application.Features.Ai.ParseExpense
{
    /// <summary>
    /// Offline fallback used when no AI provider is configured or it fails.
    /// Handles the common shapes ("spent 450 on pizza at Dominos yesterday",
    /// "Bob paid 1.2k for cab, split with Carol") with regular expressions
    /// and keyword lists. Less clever than the model, but always available.
    /// </summary>
    public static partial class RuleBasedExpenseParser
    {
        private static readonly Dictionary<string, string[]> CategoryKeywords = new()
        {
            ["Food"] = ["food", "lunch", "dinner", "breakfast", "snack", "coffee", "tea", "chai", "pizza", "burger",
                        "restaurant", "cafe", "grocer", "groceries", "swiggy", "zomato", "dominos", "domino's", "mcdonald",
                        "kfc", "starbucks", "biryani", "meal", "drinks", "beer", "sabzi", "vegetables", "fruits", "milk", "khana"],
            ["Transport"] = ["uber", "ola", "rapido", "cab", "taxi", "auto", "metro", "bus", "train", "flight", "petrol",
                             "diesel", "fuel", "parking", "toll", "ticket", "travel"],
            ["Shopping"] = ["amazon", "flipkart", "myntra", "shopping", "clothes", "shoes", "shirt", "mall", "walmart",
                            "dmart", "gift", "electronics", "phone"],
            ["Bills"] = ["rent", "electricity", "bill", "wifi", "internet", "recharge", "water", "gas", "emi",
                         "insurance", "subscription", "maintenance"],
            ["Entertainment"] = ["movie", "netflix", "spotify", "prime", "hotstar", "concert", "game", "party", "pvr",
                                 "inox", "show", "club", "bowling"]
        };

        private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
        {
            "yesterday", "today", "tonight", "kal", "aaj", "parso", "for", "on", "with", "and", "split", "paid", "by",
            "last", "this", "ago", "the", "a", "an", "in", "to", "me", "rs", "rupees", "inr", "bucks"
        };

        private static readonly string[] SelfWords = ["i", "me", "my", "myself", "maine", "mene", "main", "mai"];

        public static ExpenseParseOutput Parse(ExpenseParseInput input)
        {
            var text = input.Text.Trim();
            var amount = FindAmount(text);
            var merchant = FindMerchant(text);
            var (category, keyword) = FindCategory(text, input.Categories);
            var date = FindDate(text, input.Today);
            var (paidBy, splitWith) = FindPeople(text, input.PeopleNames);
            var description = FindDescription(text) ?? merchant ?? (keyword is null ? category : Capitalize(keyword));

            return new ExpenseParseOutput(amount, description, merchant, category, date, paidBy, splitWith);
        }

        // ---------- Amount ----------

        public static decimal? FindAmount(string text)
        {
            decimal? firstPlain = null;

            foreach (Match m in AmountRegex().Matches(text))
            {
                var number = m.Groups["num"].Value.Replace(",", "");
                if (!decimal.TryParse(number, NumberStyles.Number, CultureInfo.InvariantCulture, out var value))
                    continue;

                var suffix = m.Groups["k"].Value.ToLowerInvariant();
                if (suffix is "k") value *= 1_000;
                else if (suffix is "l" or "lakh" or "lac") value *= 100_000;

                var hasCurrency = m.Groups["pre"].Success || m.Groups["post"].Success;
                if (hasCurrency && value > 0)
                    return value;

                // "3 days ago" is a date, not money.
                var after = text[(m.Index + m.Length)..].TrimStart();
                if (Regex.IsMatch(after, @"^(days?|din|weeks?)\b", RegexOptions.IgnoreCase))
                    continue;

                if (value > 0)
                    firstPlain ??= value;
            }

            return firstPlain;
        }

        [GeneratedRegex(
            @"(?<pre>₹|\$|€|£|\brs\.?|\binr\b|\busd\b)?\s*(?<num>\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(?<k>k|l|lakh|lac)?\b\s*(?<post>rupees?|rs\b|bucks|dollars?|₹|inr\b)?",
            RegexOptions.IgnoreCase)]
        private static partial Regex AmountRegex();

        // ---------- Merchant ----------

        private static string? FindMerchant(string text)
        {
            var m = MerchantRegex().Match(text);
            if (!m.Success) return null;

            var words = m.Groups[1].Value
                .Split(' ', StringSplitOptions.RemoveEmptyEntries)
                .TakeWhile(w => !StopWords.Contains(w.Trim(',', '.')) && !char.IsDigit(w[0]))
                .Take(3)
                .Select(w => w.Trim(',', '.'))
                .ToList();

            return words.Count == 0 ? null : TitleCase(string.Join(' ', words));
        }

        [GeneratedRegex(@"\b(?:at|from|@)\s+(.+)$", RegexOptions.IgnoreCase)]
        private static partial Regex MerchantRegex();

        // ---------- Description ----------

        private static string? FindDescription(string text)
        {
            var m = DescriptionRegex().Match(text);
            if (!m.Success) return null;

            var words = m.Groups[1].Value
                .Split(' ', StringSplitOptions.RemoveEmptyEntries)
                .Select(w => w.Trim(',', '.'))
                .TakeWhile(w => w.Length > 0 && !StopWords.Contains(w) && !SelfWords.Contains(w.ToLowerInvariant())
                                && w is not "at" and not "from" && !char.IsDigit(w[0]) && !w.StartsWith('₹'))
                .Take(4)
                .ToList();

            return words.Count == 0 ? null : Capitalize(string.Join(' ', words));
        }

        // "on pizza", "for cab", "pe dinner", "ka dinner"
        [GeneratedRegex(@"\b(?:on|for|pe|par|ka|ki|ke)\s+(.+)$", RegexOptions.IgnoreCase)]
        private static partial Regex DescriptionRegex();

        // ---------- Category ----------

        /// <returns>The category and the word that matched it ("netflix" → Entertainment).</returns>
        private static (string? Category, string? Keyword) FindCategory(string text, IReadOnlyList<string> categories)
        {
            var lower = text.ToLowerInvariant();

            foreach (var (category, keywords) in CategoryKeywords)
            {
                if (!categories.Contains(category, StringComparer.OrdinalIgnoreCase))
                    continue;

                var keyword = keywords.FirstOrDefault(k => Regex.IsMatch(lower, $@"\b{Regex.Escape(k)}"));
                if (keyword is not null)
                    return (category, keyword);
            }

            return (categories.FirstOrDefault(c => c.Equals("Other", StringComparison.OrdinalIgnoreCase)), null);
        }

        // ---------- Date ----------

        public static DateOnly? FindDate(string text, DateOnly today)
        {
            var lower = text.ToLowerInvariant();

            if (Regex.IsMatch(lower, @"\b(day before yesterday|parso|parson)\b")) return today.AddDays(-2);
            if (Regex.IsMatch(lower, @"\b(yesterday|kal)\b")) return today.AddDays(-1);
            if (Regex.IsMatch(lower, @"\b(today|tonight|aaj|this morning|this evening)\b")) return today;

            var ago = Regex.Match(lower, @"\b(\d{1,2})\s*(days?|din)\s*(ago|pehle|pahle)\b");
            if (ago.Success) return today.AddDays(-int.Parse(ago.Groups[1].Value, CultureInfo.InvariantCulture));

            if (Regex.IsMatch(lower, @"\blast week\b")) return today.AddDays(-7);

            foreach (DayOfWeek day in Enum.GetValues<DayOfWeek>())
            {
                if (!Regex.IsMatch(lower, $@"\b(last |on |this )?{day.ToString().ToLowerInvariant()}\b"))
                    continue;

                // Most recent such day that is not in the future.
                var diff = ((int)today.DayOfWeek - (int)day + 7) % 7;
                return today.AddDays(-diff);
            }

            return null;
        }

        // ---------- People ----------

        private static (string? PaidBy, IReadOnlyList<string> SplitWith) FindPeople(
            string text, IReadOnlyList<string> people)
        {
            if (people.Count == 0)
                return (null, []);

            var lower = text.ToLowerInvariant();
            string? paidBy = null;

            var mentioned = people
                .Where(p => NamePattern(p).IsMatch(lower))
                .ToList();

            foreach (var person in mentioned)
            {
                var first = Regex.Escape(FirstName(person).ToLowerInvariant());
                if (Regex.IsMatch(lower, $@"\bpaid by {first}\b|\b{first}\s+(?:\w+\s+)?(?:paid|ne pay|ne diya|ne diye)\b"))
                {
                    paidBy = person;
                    break;
                }
            }

            if (paidBy is null && Regex.IsMatch(lower, @"\b(i paid|i spent|maine|mene|paid by me)\b"))
                paidBy = "me";

            var splitWith = mentioned.Where(p => p != paidBy).ToList();

            // "split with Bob" or "with Bob": the speaker shares the cost too.
            if (splitWith.Count > 0 && Regex.IsMatch(lower, @"\b(with|between|among|saath|sath)\b"))
                splitWith.Insert(0, "me");

            if (splitWith.Count > 0 && paidBy is not null && paidBy != "me")
                splitWith.Insert(0, paidBy);

            return (paidBy, splitWith.Distinct().ToList());
        }

        private static Regex NamePattern(string name) =>
            new($@"\b{Regex.Escape(FirstName(name).ToLowerInvariant())}\b");

        private static string FirstName(string name) =>
            name.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? name;

        // ---------- Helpers ----------

        private static string Capitalize(string value) =>
            value.Length == 0 ? value : char.ToUpperInvariant(value[0]) + value[1..];

        private static string TitleCase(string value) =>
            string.Join(' ', value.Split(' ').Select(Capitalize));
    }
}
