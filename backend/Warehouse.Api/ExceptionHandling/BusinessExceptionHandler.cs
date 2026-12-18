
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.Data.SqlClient;
using Warehouse.Application.Exceptions;

namespace Warehouse.Api.ExceptionHandling;

// Zamieniam wyjątki biznesowe na odpowiedzi HTTP.
public sealed class BusinessExceptionHandler : IExceptionHandler
{
    private const int ClientClosedRequestStatusCode = 499;

    // Przetwarzam dane dotyczące systemu magazynowego.
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        // Mapuję wyjątki biznesowe i infrastrukturalne na odpowiednie kody HTTP.
        var statusCode = exception switch
        {
            SqlException =>
                StatusCodes.Status503ServiceUnavailable,

            TimeoutException =>
                StatusCodes.Status503ServiceUnavailable,

            OperationCanceledException or TaskCanceledException
                when httpContext.RequestAborted.IsCancellationRequested =>
                    ClientClosedRequestStatusCode,

            OperationCanceledException or TaskCanceledException =>
                StatusCodes.Status503ServiceUnavailable,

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
            StatusCodes.Status503ServiceUnavailable => "Service unavailable",
            ClientClosedRequestStatusCode => "Request canceled",
            _ => "Invalid request"
        };

        var detail = statusCode switch
        {
            ClientClosedRequestStatusCode => "Żądanie zostało anulowane przez klienta.",
            StatusCodes.Status503ServiceUnavailable =>
                "Usługa bazy danych jest chwilowo niedostępna. Spróbuj ponownie za moment.",
            _ => exception.Message
        };

        await Results.Problem(
            statusCode: statusCode,
            title: title,
            detail: detail,
            instance: httpContext.Request.Path.Value
        ).ExecuteAsync(httpContext);

        return true;
    }
}
