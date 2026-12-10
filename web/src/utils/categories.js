import { Utensils, Bus, ShoppingBag, ReceiptText, Tv, Tag } from 'lucide-react';

/** Personal expense categories, in the order the server accepts them. */
export const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Other'];

export const CATEGORY_ICONS = {
  Food: Utensils,
  Transport: Bus,
  Shopping: ShoppingBag,
  Bills: ReceiptText,
  Entertainment: Tv,
  Other: Tag,
};

export const categoryIcon = (category) => CATEGORY_ICONS[category] ?? Tag;

export const CATEGORY_OPTIONS = CATEGORIES.map((cat) => ({ value: cat, label: cat, icon: categoryIcon(cat) }));

/** Today's date in the user's own calendar, as yyyy-MM-dd. */
export const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
