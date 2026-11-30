
using Microsoft.AspNetCore.Diagnostics;
using Warehouse.Application.Exceptions;

namespace Warehouse.Api.ExceptionHandling;

public sealed class BusinessExceptionHandler : IExceptionHandler
{
    private const int ClientClosedRequestStatusCode = 499;

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        // Mapuję wyjątki biznesowe na odpowiednie kody HTTP.
        var statusCode = exception switch
        {
            OperationCanceledException or TaskCanceledException =>
                ClientClosedRequestStatusCode,

            DuplicateProductCategoryCodeException =>
                StatusCodes.Status409Conflict,

            DuplicateUnitOfMeasureCodeException =>
                StatusCodes.Status409Conflict,

            DuplicateProductCodeException =>
                StatusCodes.Status409Conflict,

            DuplicateProductBatchException =>
                StatusCodes.Status409Conflict,

            InvalidProductReferenceException =>
                StatusCodes.Status400BadRequest,

            InvalidProductBatchException =>
                StatusCodes.Status400BadRequest,

            DuplicateLogisticUnitCodeException =>
                StatusCodes.Status409Conflict,

            InvalidLogisticUnitException =>
                StatusCodes.Status400BadRequest,

            DuplicateLogisticUnitItemException =>
                StatusCodes.Status409Conflict,

            InvalidLogisticUnitItemException =>
                StatusCodes.Status400BadRequest,

            DuplicateWarehouseCodeException =>
                StatusCodes.Status409Conflict,

            InvalidWarehouseException =>
                StatusCodes.Status400BadRequest,

            DuplicateWarehouseZoneCodeException =>
                StatusCodes.Status409Conflict,

            InvalidWarehouseZoneException =>
                StatusCodes.Status400BadRequest,

            DuplicateStorageLocationCodeException =>
                StatusCodes.Status409Conflict,

            InvalidStorageLocationException =>
                StatusCodes.Status400BadRequest,

            ConcurrentLogisticUnitModificationException =>
                StatusCodes.Status409Conflict,

            DuplicateGoodsReceiptException =>
                StatusCodes.Status409Conflict,

            InvalidGoodsReceiptException =>
                StatusCodes.Status400BadRequest,

            GoodsReceiptAlreadyConfirmedException =>
                StatusCodes.Status409Conflict,

            ConcurrentGoodsReceiptModificationException =>
                StatusCodes.Status409Conflict,

            DuplicateWarehouseOrderException =>
                StatusCodes.Status409Conflict,

            InvalidWarehouseOrderException =>
                StatusCodes.Status400BadRequest,

            ConcurrentWarehouseOrderModificationException =>
                StatusCodes.Status409Conflict,

            WarehouseOrderAlreadyReleasedException =>
                StatusCodes.Status409Conflict,

            InsufficientWarehouseStockException =>
                StatusCodes.Status409Conflict,

            InvalidPickingOperationException =>
                StatusCodes.Status400BadRequest,

            PickingConflictException =>
                StatusCodes.Status409Conflict,

            ConcurrentPickingOperationException =>
                StatusCodes.Status409Conflict,

            WarehouseOrderNotFullyPickedException =>
                StatusCodes.Status409Conflict,

            InvalidShipmentException =>
                StatusCodes.Status400BadRequest,

            ShipmentConflictException =>
                StatusCodes.Status409Conflict,

            ConcurrentShipmentModificationException =>
                StatusCodes.Status409Conflict,



            _ => 0
        };

        if (statusCode == 0)
        {
            return false;
        }

        // Ustawiam tytuł problem details zależnie od typu błędu.
        var title = statusCode switch
        {
            StatusCodes.Status409Conflict => "Conflict",
            ClientClosedRequestStatusCode => "Request canceled",
            _ => "Invalid request"
        };

        var detail = statusCode == ClientClosedRequestStatusCode
            ? "Żądanie zostało anulowane."
            : exception.Message;

        await Results.Problem(
            statusCode: statusCode,
            title: title,
            detail: detail,
            instance: httpContext.Request.Path.Value
        ).ExecuteAsync(httpContext);

        return true;
    }
}
