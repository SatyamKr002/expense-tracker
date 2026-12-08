using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Common.Exceptions
{
    public sealed class ValidationException : Exception
    {
        public IReadOnlyDictionary<string, string[]> Errors { get; }

        public ValidationException(string message) 
            : base(message)
        {
            Errors = new Dictionary<string, string[]>();
        }

        public ValidationException(IReadOnlyDictionary<string, string[]> errors)
            : base("One or more validation error occurred.")
        {
            Errors = errors;
        }
    }
}
