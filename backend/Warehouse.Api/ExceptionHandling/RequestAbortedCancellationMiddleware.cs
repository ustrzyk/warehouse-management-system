namespace Warehouse.Api.ExceptionHandling;

// Obsługuję część odpowiedzialną za magazynów.
public sealed class RequestAbortedCancellationMiddleware
{
    private readonly RequestDelegate _next;

    public RequestAbortedCancellationMiddleware(
        RequestDelegate next)
    {
        _next = next;
    }

    // Obsługuję dane.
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
