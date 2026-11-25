-- 캐릭터 스토리 게시판 (slug: story)
--
-- 이 파일은 스테이징 Supabase 프로젝트 cuyqchmdcnsgzkwyclji 에서만,
-- 대시보드 SQL Editor로 한 번 실행합니다.
-- 라이브 프로젝트(htarwisgkkphutxxnuak)에는 실행하지 않습니다.
-- 앱 서버나 이 저장소의 배포가 SQL을 대신 실행하지 않습니다.
--
-- 트랜잭션이라, 중간에 실패하면 아무것도 남지 않습니다.
-- 한 번 성공한 뒤 다시 실행해도 게시판 행, 컬럼, 정책, 뷰 컬럼을 중복으로 만들지 않습니다.
-- 유니크 인덱스는 현재 story 게시판 id에 맞춰 다시 만듭니다.
--
-- 기존 공개 글 읽기, 운영자의 삭제 / 비공개 / 복구는 그대로 둡니다.
-- 좋아요·댓글 수 갱신처럼 본문을 건드리지 않는 UPDATE도 막지 않습니다.

BEGIN;

DO $$
BEGIN
  IF to_regclass('community.posts') IS NULL OR to_regclass('community.boards') IS NULL THEN
    RAISE EXCEPTION 'community.posts 또는 community.boards 가 없습니다. 스테이징 커뮤니티 스키마인지 확인하세요.';
  END IF;
  IF to_regprocedure('community.is_admin()') IS NULL THEN
    RAISE EXCEPTION 'community.is_admin() 이 없습니다. 스테이징 커뮤니티 스키마인지 확인하세요.';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM community.boards
    WHERE game_id = 'abyssgate' AND slug = 'free' AND name_ko = '자유게시판'
  ) THEN
    RAISE EXCEPTION '어비스게이트 자유게시판이 없습니다. 이 스크립트는 스테이징 커뮤니티용입니다.';
  END IF;
END $$;

ALTER TABLE community.posts
  ADD COLUMN IF NOT EXISTS character_id text;

COMMENT ON COLUMN community.posts.character_id IS
  '플레이어 카드 5자리 ID. story 게시판에서만 쓰고, 캐릭터마다 글은 하나. 나이·성별은 저장하지 않습니다.';

ALTER TABLE community.posts
  DROP CONSTRAINT IF EXISTS posts_character_id_digits;

ALTER TABLE community.posts
  ADD CONSTRAINT posts_character_id_digits
  CHECK (character_id IS NULL OR character_id ~ '^[0-9]{5}$');

INSERT INTO community.boards (game_id, slug, name_ko, sort, is_private)
SELECT 'abyssgate', 'story', '캐릭터 스토리', 15, false
WHERE NOT EXISTS (
  SELECT 1 FROM community.boards WHERE game_id = 'abyssgate' AND slug = 'story'
);

-- 부분 유니크 인덱스의 WHERE에는 서브쿼리를 넣을 수 없어서, 실행 시점의 board id를 박습니다.
DO $$
DECLARE
  story_id bigint;
BEGIN
  SELECT id INTO story_id
  FROM community.boards
  WHERE game_id = 'abyssgate' AND slug = 'story';
  IF story_id IS NULL THEN
    RAISE EXCEPTION 'story 게시판을 만들지 못했습니다.';
  END IF;
  EXECUTE 'DROP INDEX IF EXISTS community.posts_story_character_id_uidx';
  EXECUTE format(
    'CREATE UNIQUE INDEX posts_story_character_id_uidx ON community.posts (character_id) WHERE board_id = %s AND character_id IS NOT NULL',
    story_id
  );
END $$;

CREATE OR REPLACE FUNCTION community.is_story_board(board bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = community, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM community.boards
    WHERE id = board AND slug = 'story'
  );
$$;

COMMENT ON FUNCTION community.is_story_board(bigint) IS
  'board id가 캐릭터 스토리 게시판인지. RLS에서 slug를 직접 읽지 않도록 합니다.';

CREATE OR REPLACE FUNCTION community.enforce_story_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = community, public
AS $$
DECLARE
  on_story boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    on_story := community.is_story_board(NEW.board_id);
    IF on_story THEN
      IF NOT community.is_admin() THEN
        RAISE EXCEPTION '캐릭터 스토리는 운영자만 쓸 수 있어요.' USING ERRCODE = '42501';
      END IF;
      IF NEW.character_id IS NULL OR NEW.character_id !~ '^[0-9]{5}$' THEN
        RAISE EXCEPTION '캐릭터 ID는 5자리 숫자여야 해요.' USING ERRCODE = '23514';
      END IF;
    ELSIF NEW.character_id IS NOT NULL THEN
      RAISE EXCEPTION '캐릭터 ID는 캐릭터 스토리 게시판에서만 쓸 수 있어요.' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- 좋아요·댓글 수처럼 본문과 캐릭터를 그대로 두는 갱신은 통과시킵니다.
    IF NEW.title IS NOT DISTINCT FROM OLD.title
      AND NEW.body IS NOT DISTINCT FROM OLD.body
      AND NEW.image_paths IS NOT DISTINCT FROM OLD.image_paths
      AND NEW.character_id IS NOT DISTINCT FROM OLD.character_id
      AND NEW.board_id IS NOT DISTINCT FROM OLD.board_id
      AND NEW.is_hidden IS NOT DISTINCT FROM OLD.is_hidden
      AND NEW.author_id IS NOT DISTINCT FROM OLD.author_id
    THEN
      RETURN NEW;
    END IF;

    on_story := community.is_story_board(OLD.board_id) OR community.is_story_board(NEW.board_id);
    IF on_story THEN
      IF NOT community.is_admin() THEN
        RAISE EXCEPTION '캐릭터 스토리는 운영자만 수정할 수 있어요.' USING ERRCODE = '42501';
      END IF;
      IF NEW.board_id IS DISTINCT FROM OLD.board_id THEN
        RAISE EXCEPTION '캐릭터 스토리 글은 다른 게시판으로 옮길 수 없어요.' USING ERRCODE = '23514';
      END IF;
      IF NEW.character_id IS NULL OR NEW.character_id !~ '^[0-9]{5}$' THEN
        RAISE EXCEPTION '캐릭터 ID는 5자리 숫자여야 해요.' USING ERRCODE = '23514';
      END IF;
      RETURN NEW;
    END IF;

    IF NEW.character_id IS DISTINCT FROM OLD.character_id THEN
      IF NOT community.is_admin() THEN
        RAISE EXCEPTION '캐릭터는 운영자만 바꿀 수 있어요.' USING ERRCODE = '42501';
      END IF;
      IF NEW.character_id IS NOT NULL THEN
        RAISE EXCEPTION '캐릭터 ID는 캐릭터 스토리 게시판에서만 쓸 수 있어요.' USING ERRCODE = '23514';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END $$;

COMMENT ON FUNCTION community.enforce_story_post() IS
  'story 글의 작성·수정은 운영자만. 다른 게시판에는 character_id를 두지 않습니다. 삭제는 기존 정책을 따릅니다.';

REVOKE ALL ON FUNCTION community.is_story_board(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION community.enforce_story_post() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION community.is_story_board(bigint) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION community.enforce_story_post() TO anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION community.is_story_board(bigint) TO service_role;
    GRANT EXECUTE ON FUNCTION community.enforce_story_post() TO service_role;
  END IF;
END $$;

DROP TRIGGER IF EXISTS posts_enforce_story ON community.posts;
CREATE TRIGGER posts_enforce_story
  BEFORE INSERT OR UPDATE ON community.posts
  FOR EACH ROW
  EXECUTE FUNCTION community.enforce_story_post();

-- 기존 permissive INSERT 정책(회원만 작성)에 더해집니다. story는 운영자만, character_id는 story에서만.
DROP POLICY IF EXISTS posts_story_insert_admin ON community.posts;
CREATE POLICY posts_story_insert_admin
  ON community.posts
  AS RESTRICTIVE
  FOR INSERT
  WITH CHECK (
    (
      NOT community.is_story_board(board_id)
      AND character_id IS NULL
    )
    OR (
      community.is_story_board(board_id)
      AND community.is_admin()
      AND character_id ~ '^[0-9]{5}$'
    )
  );

-- 읽기는 새 정책을 만들지 않습니다. story 보드는 is_private = false 라서
-- 지금 공개 게시판과 같이 비로그인 방문자도 읽고, 비공개(is_hidden) 글은 기존 RLS대로 운영자·작성자만 봅니다.
-- UPDATE를 통째로 막는 restrictive 정책은 넣지 않습니다. 그러면 좋아요·댓글 수 갱신까지 막힙니다.
-- 본문·캐릭터·비공개 전환은 위의 트리거가 운영자만 허용합니다. 삭제·복구는 기존 정책 그대로입니다.

-- post_list / post_detail 정의는 저장소에 없어서, 현재 뷰를 감싸 character_id만 뒤에 붙입니다.
-- 이미 붙어 있으면 건너뜁니다. security_invoker 같은 기존 옵션은 유지합니다.
CREATE OR REPLACE FUNCTION community._append_story_character_id(view_name text)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  def text;
  with_sql text := '';
BEGIN
  IF view_name NOT IN ('post_list', 'post_detail') THEN
    RAISE EXCEPTION '허용되지 않은 뷰입니다.';
  END IF;
  IF to_regclass(format('community.%I', view_name)) IS NULL THEN
    RAISE EXCEPTION 'community 뷰가 없습니다: %', view_name;
  END IF;
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'community'
      AND table_name = view_name
      AND column_name = 'character_id'
  ) THEN
    RAISE NOTICE '% 에는 이미 character_id 가 있습니다.', view_name;
    RETURN;
  END IF;

  def := pg_get_viewdef(format('community.%I', view_name)::regclass, true);
  def := regexp_replace(def, ';\s*$', '');

  SELECT string_agg(option, ', ')
    INTO with_sql
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  CROSS JOIN LATERAL unnest(COALESCE(c.reloptions, ARRAY[]::text[])) AS option
  WHERE n.nspname = 'community'
    AND c.relname = view_name
    AND option ~ '^(security_invoker|security_barrier|check_option)=';

  IF with_sql IS NULL OR with_sql = '' THEN
    EXECUTE
      'CREATE OR REPLACE VIEW community.' || quote_ident(view_name)
      || ' AS SELECT v.*, p.character_id FROM (' || def || ') v JOIN community.posts p ON p.id = v.id';
  ELSE
    EXECUTE
      'CREATE OR REPLACE VIEW community.' || quote_ident(view_name)
      || ' WITH (' || with_sql || ')'
      || ' AS SELECT v.*, p.character_id FROM (' || def || ') v JOIN community.posts p ON p.id = v.id';
  END IF;
END $$;

SELECT community._append_story_character_id('post_list');
SELECT community._append_story_character_id('post_detail');
DROP FUNCTION community._append_story_character_id(text);

NOTIFY pgrst, 'reload schema';

COMMIT;

-- 실행 결과 확인. character_id 가 posts, post_list, post_detail 세 곳에 있어야 합니다.
SELECT table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'community'
  AND column_name = 'character_id'
  AND table_name IN ('posts', 'post_list', 'post_detail')
ORDER BY table_name;

SELECT id, game_id, slug, name_ko, sort, is_private
FROM community.boards
WHERE game_id = 'abyssgate' AND slug = 'story';
