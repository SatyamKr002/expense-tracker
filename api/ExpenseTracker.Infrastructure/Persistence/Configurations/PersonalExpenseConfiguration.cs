using ExpenseTracker.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ExpenseTracker.Infrastructure.Persistence.Configurations
{
    public class PersonalExpenseConfiguration : IEntityTypeConfiguration<PersonalExpense>
    {
        public void Configure(EntityTypeBuilder<PersonalExpense> builder)
        {
            builder.ToTable("PersonalExpenses");

            builder.HasKey(x => x.Id);

            builder.Property(x => x.Description)
                .HasMaxLength(PersonalExpense.DescriptionMaxLength)
                .IsRequired();

            builder.Property(x => x.Amount)
                .HasPrecision(18, 2)
                .IsRequired();

            builder.Property(x => x.Category)
                .HasMaxLength(50)
                .IsRequired();

            builder.Property(x => x.Notes)
                .HasMaxLength(PersonalExpense.NotesMaxLength);

            builder.Property(x => x.Date).IsRequired();
            builder.Property(x => x.CreatedAt).IsRequired();

            // Every query is "this user's expenses, newest first".
            builder.HasIndex(x => new { x.UserId, x.Date });

            builder.HasOne<User>()
                .WithMany()
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}
