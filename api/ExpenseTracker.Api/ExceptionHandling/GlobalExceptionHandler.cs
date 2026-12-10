using ExpenseTracker.Application.Common.Exceptions;
using ExpenseTracker.Domain.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace ExpenseTracker.Api.ExceptionHandling
{
    public sealed class GlobalExceptionHandler
        : IExceptionHandler
    {
        private readonly ILogger<GlobalExceptionHandler> _logger;

        public GlobalExceptionHandler(
            ILogger<GlobalExceptionHandler> logger)
        {
            _logger = logger;
        }

        public async ValueTask<bool> TryHandleAsync(
            HttpContext httpContext,
            Exception exception,
            CancellationToken cancellationToken)
        {
            var problemDetails = exception switch
            {
                NotFoundException ex =>
                    CreateProblemDetails(
                        StatusCodes.Status404NotFound,
                        "Resource not found",
                        ex.Message),

                ConflictException ex =>
                    CreateProblemDetails(
                        StatusCodes.Status409Conflict,
                        "Conflict",
                        ex.Message),

                ValidationException ex =>
                    CreateValidationProblemDetails(ex),

                ArgumentException ex =>
                    CreateProblemDetails(
                        StatusCodes.Status400BadRequest,
                        "Invalid request",
                        ex.Message),

                // Someone else changed the same row first (e.g. two requests
                // refreshing with one token at the same moment).
                DbUpdateConcurrencyException =>
                    CreateProblemDetails(
                        StatusCodes.Status409Conflict,
                        "Conflict",
                        "This record was changed by another request. Please try again."),

                // Unique index violation (e.g. two sign-ups with the same
                // email at the same moment, or adding a member twice).
                DbUpdateException { InnerException: SqlException { Number: 2601 or 2627 } } =>
                    CreateProblemDetails(
                        StatusCodes.Status409Conflict,
                        "Conflict",
                        "This record already exists."),

                DomainException ex =>
                    CreateProblemDetails(
                        StatusCodes.Status400BadRequest,
                        "Business rule violation",
                        ex.Message),
               
                UnauthorizedAccessException ex =>
                    CreateProblemDetails(
                        StatusCodes.Status401Unauthorized,
                        "Unauthorized",
                        ex.Message),

                ForbiddenException ex =>
                    CreateProblemDetails(
                        StatusCodes.Status403Forbidden,
                        "Forbidden",
                        ex.Message),


                _ =>
                    CreateProblemDetails(
                        StatusCodes.Status500InternalServerError,
                        "Internal server error",
                        "An unexpected error occurred.")
            };

            problemDetails.Extensions["traceId"] = httpContext.TraceIdentifier;

            if (problemDetails.Status >= 500)
            {
                _logger.LogError(
                    exception,
                    "Unhandled exception occurred while processing {Method} {Path}",
                    httpContext.Request.Method,
                    httpContext.Request.Path);
            }
            else
            {
                _logger.LogWarning(
                    exception,
                    "Request failed with status {StatusCode}: {Method} {Path}",
                    problemDetails.Status,
                    httpContext.Request.Method,
                    httpContext.Request.Path);
            }

            httpContext.Response.StatusCode =
                problemDetails.Status
                ?? StatusCodes.Status500InternalServerError;

            await httpContext.Response.WriteAsJsonAsync(
                problemDetails,
                problemDetails.GetType(),
                cancellationToken);

            return true;
        }

        private static ProblemDetails CreateProblemDetails(
            int status,
            string title,
            string detail)
        {
            return new ProblemDetails
            {
                Status = status,
                Title = title,
                Detail = detail
            };
        }

        private static ValidationProblemDetails
            CreateValidationProblemDetails(
                ValidationException exception)
        {
            return new ValidationProblemDetails(
                exception.Errors.ToDictionary(
                    x => x.Key,
                    x => x.Value))
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Validation failed",
                Detail = exception.Message
            };
        }
    }
}
