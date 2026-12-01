-- Visual theme for custom cases (cover art is rendered by the web app): {"emblem","primary","secondary","pattern"}
ALTER TABLE cases ADD COLUMN theme JSONB;
