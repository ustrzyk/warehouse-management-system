namespace Warehouse.Api.ExceptionHandling;

// Przerywam obsługę żądania, gdy klient anuluje połączenie.
public sealed class RequestAbortedCancellationMiddleware
{
    private readonly RequestDelegate _next;

    public RequestAbortedCancellationMiddleware(
        RequestDelegate next)
    {
        _next = next;
    }

    // Przetwarzam dane dotyczące systemu magazynowego.
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (OperationCanceledException)
            when (context.RequestAborted.IsCancellationRequested)
        {
            // Klient anulował żądanie — kończymy pipeline bez dalszej obsługi.
        }
    }
}
