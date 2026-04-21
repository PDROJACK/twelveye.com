-- Migration: add category (X) and subcategory (Y) to leaderboard_categories
-- Run in Supabase SQL Editor after leaderboard_schema.sql

alter table leaderboard_categories
  add column if not exists category   text,
  add column if not exists subcategory text;
