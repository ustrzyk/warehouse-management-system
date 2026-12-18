using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam przy błędnych danych partii, np. niepoprawnych datach.
public sealed class InvalidProductBatchException : Exception
{
    public InvalidProductBatchException(string message)
        : base(message)
    {
    }
}
