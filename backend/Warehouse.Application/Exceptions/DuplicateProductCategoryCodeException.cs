using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Zgłaszam zajęty kod kategorii produktów.
public sealed class DuplicateProductCategoryCodeException
    : Exception
{
    public DuplicateProductCategoryCodeException(
        Exception? innerException = null)
        : base(
            "Kategoria o podanym kodzie już istnieje.",
            innerException)
    {
    }
}
