select 'objects/' || (body#>>'{file,key}') from iris_portal.entries where body#>>'{file,key}' is not null
union
select 'objects/' || (body#>>'{artwork,key}') from iris_portal.entries where body#>>'{artwork,key}' is not null
union
select 'assets/' || coalesce(body->>'objectKey','') from iris_portal.entries where kind='PublicAsset';
