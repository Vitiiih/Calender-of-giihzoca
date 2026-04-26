import { Utensils, Car, Home, Gamepad2, HeartPulse, GraduationCap, ShoppingBag, MoreHorizontal, DollarSign, Briefcase, Package, TrendingUp } from "lucide-react";
import { Category } from "./types";

export const EXPENSE_CATEGORIES: Category[] = [
  { id: 'food', name: 'Alimentação', icon: Utensils, color: '#F59E0B' },
  { id: 'transport', name: 'Transporte', icon: Car, color: '#3B82F6' },
  { id: 'housing', name: 'Moradia', icon: Home, color: '#F43F5E' },
  { id: 'leisure', name: 'Lazer', icon: Gamepad2, color: '#8B5CF6' },
  { id: 'health', name: 'Saúde', icon: HeartPulse, color: '#10B981' },
  { id: 'education', name: 'Educação', icon: GraduationCap, color: '#F59E0B' },
  { id: 'shopping', name: 'Compras', icon: ShoppingBag, color: '#06B6D4' },
];

export const INCOME_CATEGORIES: Category[] = [
  { id: 'salary', name: 'Salário', icon: DollarSign, color: '#10B981' },
  { id: 'freelance', name: 'Freelance', icon: Briefcase, color: '#3B82F6' },
  { id: 'services', name: 'Serviços', icon: Package, color: '#8B5CF6' },
  { id: 'investments', name: 'Rendimentos', icon: TrendingUp, color: '#F59E0B' },
  { id: 'other_income', name: 'Outros', icon: MoreHorizontal, color: '#64748B' },
];

export const getCategoryIcon = (categoryId?: string, isIncome: boolean = false) => {
  const cat = (isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).find(c => c.id === categoryId);
  return cat ? cat.icon : MoreHorizontal;
};

export const getCategoryColor = (categoryId?: string, isIncome: boolean = false) => {
  const cat = (isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).find(c => c.id === categoryId);
  return cat ? cat.color : '#64748B';
};
