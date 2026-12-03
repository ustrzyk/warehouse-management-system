using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Warehouse.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPickingOperationUser : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "PickedByUserId",
                table: "PickingOperations",
                type: "nvarchar(450)",
                maxLength: 450,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_PickingOperations_PickedByUserId_PickedAtUtc",
                table: "PickingOperations",
                columns: new[] { "PickedByUserId", "PickedAtUtc" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_PickingOperations_PickedByUserId_PickedAtUtc",
                table: "PickingOperations");

            migrationBuilder.DropColumn(
                name: "PickedByUserId",
                table: "PickingOperations");
        }
    }
}
