using System;
using System.Collections.Generic;
using System.Text;

namespace ExpenseTracker.Application.Abstractions.Authentication
{
    public interface IPasswordHasher
    {
        string Hash(string password);
        bool Verify(string password, string passwordHash);
    }
}
