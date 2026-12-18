using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam, gdy pozycji nie da się dodać lub zmienić na palecie.
public sealed class InvalidLogisticUnitItemException : Exception
{
    public InvalidLogisticUnitItemException(string message)
        : base(message)
    {
    }
}
