using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Zgłaszam, gdy produkt wskazuje na nieistniejącą lub nieaktywną kategorię albo jednostkę.
public sealed class InvalidProductReferenceException : Exception
{
    public InvalidProductReferenceException(string message)
        : base(message)
    {
    }
}
