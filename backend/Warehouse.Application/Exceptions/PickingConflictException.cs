using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Zgłaszam konflikt kompletacji, np. ponowione żądanie z innymi danymi.
public sealed class PickingConflictException : Exception
{
    public PickingConflictException(
        string message,
        Exception? innerException = null)
        : base(message, innerException)
    {
    }
}
