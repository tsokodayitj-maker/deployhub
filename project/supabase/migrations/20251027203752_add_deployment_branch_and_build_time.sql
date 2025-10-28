/*
  # Add Missing Columns to Deployments Table

  1. Changes
    - Add `branch` column (text) - tracks which git branch was deployed
    - Add `build_time` column (integer, default 0) - tracks build duration in seconds
  
  2. Notes
    - Branch information is useful for tracking deployment source
    - Build time helps monitor deployment performance
*/

DO $$
BEGIN
  -- Add branch column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'deployments' AND column_name = 'branch'
  ) THEN
    ALTER TABLE deployments ADD COLUMN branch text DEFAULT 'main' NOT NULL;
  END IF;

  -- Add build_time column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'deployments' AND column_name = 'build_time'
  ) THEN
    ALTER TABLE deployments ADD COLUMN build_time integer DEFAULT 0 NOT NULL;
  END IF;
END $$;