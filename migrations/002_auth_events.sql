CREATE TABLE auth_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  operation text NOT NULL CHECK (operation IN ('sign_in', 'sign_out')),
  result text NOT NULL CHECK (result IN ('accepted', 'rejected')),
  user_id uuid REFERENCES users (id) ON DELETE SET NULL,
  occurred_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (result = 'accepted' OR (operation = 'sign_in' AND user_id IS NULL))
);
