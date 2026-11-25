-- 캐릭터 스토리 글이 등록되지 않을 때 실행하는 추가분.
--
-- 스테이징 프로젝트 cuyqchmdcnsgzkwyclji 의 SQL Editor에서만 실행합니다.
-- 라이브 프로젝트(htarwisgkkphutxxnuak)에는 실행하지 않습니다.
-- 이 파일은 권한만 더합니다. 행을 지우거나 정책을 바꾸지 않습니다.
-- 이미 권한이 있으면 GRANT는 아무 것도 바꾸지 않고 그대로 성공합니다.
--
-- 왜 필요한가:
-- 글 등록은 다른 게시판과 같이 community.posts 에 INSERT 합니다.
-- 스토리 글만 character_id 를 같이 넣습니다.
-- 테이블 전체가 아니라 열 단위로 INSERT/UPDATE 가 열려 있으면,
-- 나중에 추가된 character_id 는 그 목록에 없어서
-- 트리거와 is_admin() 에 닿기 전에 42501 permission denied for column character_id 로 거절됩니다.
-- 다른 게시판 글과 비공개 전환은 이 열을 쓰지 않아서 그대로 동작합니다.
-- 카드 그림과 스탯은 CSV라서, 저장이 거절돼도 입력 화면에는 나옵니다.

BEGIN;

GRANT SELECT (character_id), INSERT (character_id), UPDATE (character_id)
  ON TABLE community.posts
  TO authenticated;

GRANT SELECT (character_id)
  ON TABLE community.posts
  TO anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- 확인용. authenticated 에 INSERT, UPDATE, SELECT 가 보여야 합니다.
SELECT grantee, privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'community'
  AND table_name = 'posts'
  AND column_name = 'character_id'
ORDER BY grantee, privilege_type;
