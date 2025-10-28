/*
  # Add Missing Columns to Projects Table

  1. Changes
    - Add `install_command` column (text, default 'npm install')
    - Add `framework` column (text, default 'react')
    - Add `status` column (text, default 'active')
    - Add `subdomain` column (text, unique, for default project URLs)
  
  2. Notes
    - All columns have sensible defaults
    - Subdomain must be unique for URL routing
    - Status tracks project active/inactive state
*/

DO $$
BEGIN
  -- Add install_command column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'install_command'
  ) THEN
    ALTER TABLE projects ADD COLUMN install_command text DEFAULT 'npm install' NOT NULL;
  END IF;

  -- Add framework column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'framework'
  ) THEN
    ALTER TABLE projects ADD COLUMN framework text DEFAULT 'react' NOT NULL;
  END IF;

  -- Add status column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'status'
  ) THEN
    ALTER TABLE projects ADD COLUMN status text DEFAULT 'active' NOT NULL;
  END IF;

  -- Add subdomain column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'projects' AND column_name = 'subdomain'
  ) THEN
    ALTER TABLE projects ADD COLUMN subdomain text UNIQUE NOT NULL DEFAULT '';
  END IF;
END $$;

-- Create index on subdomain for faster lookups
CREATE INDEX IF NOT EXISTS idx_projects_subdomain ON projects(subdomain);