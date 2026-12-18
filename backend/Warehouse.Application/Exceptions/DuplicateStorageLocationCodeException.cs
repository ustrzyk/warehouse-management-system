using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Zgłaszam powtórzony kod lokalizacji w obrębie jednej strefy.
public sealed class DuplicateStorageLocationCodeException : Exception
{
    public DuplicateStorageLocationCodeException(
        Exception? innerException = null)
        : base(
            "Lokalizacja o podanym kodzie już istnieje w tej strefie.",
            innerException)
    {
    }
}
