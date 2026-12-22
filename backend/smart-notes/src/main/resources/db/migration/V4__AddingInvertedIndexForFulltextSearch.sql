ALTER TABLE pages ADD FULLTEXT ft_pages_title_description (title,description);
ALTER TABLE blocks ADD FULLTEXT ft_blocks_content (content);