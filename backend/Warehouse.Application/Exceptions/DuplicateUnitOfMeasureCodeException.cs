using System;
using System.Collections.Generic;
using System.Text;

namespace Warehouse.Application.Exceptions;

// Rzucam, gdy kod jednostki miary już istnieje.
public sealed class DuplicateUnitOfMeasureCodeException
    : Exception
{
    public DuplicateUnitOfMeasureCodeException(
        Exception? innerException = null)
        : base(
            "Jednostka miary o podanym kodzie już istnieje.",
            innerException)
    {
    }
}