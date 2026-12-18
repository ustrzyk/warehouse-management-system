using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Zgłaszam zdublowany numer przyjęcia albo powtórzoną pozycję.
public sealed class DuplicateGoodsReceiptException : Exception
{
    public DuplicateGoodsReceiptException(
        Exception? innerException = null)
        : base(
            "Dokument o tym numerze lub taka pozycja już istnieje.",
            innerException)
    {
    }
}
