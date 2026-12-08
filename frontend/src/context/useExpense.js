import { createContext, useContext } from 'react';

export const ExpenseContext = createContext(null);

export function useExpense() {
  const context = useContext(ExpenseContext);
  if (!context) {
    throw new Error('useExpense must be used within an ExpenseProvider');
  }
  return context;
}
