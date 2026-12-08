using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Domain.Enums
{
    public enum SplitType
    {
        Equal = 1,
        Exact = 2,
        Percentage = 3,

        /// <summary>Weighted: 2 shares pays twice as much as 1 share (e.g. a couple vs a single).</summary>
        Shares = 4
    }
}
