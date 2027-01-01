-- Arabic names for departments. A department not listed here has none until someone adds it.
ALTER TABLE departments ADD COLUMN name_ar TEXT;

CREATE FUNCTION default_name_ar(name TEXT) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE lower(name)
        WHEN 'administration' THEN 'الإدارة'
        WHEN 'engineering workshops' THEN 'المشاغل الهندسية'
        WHEN 'finance' THEN 'المالية'
        WHEN 'human resources' THEN 'الموارد البشرية'
        WHEN 'information technology' THEN 'تكنولوجيا المعلومات'
        WHEN 'knowledge management' THEN 'إدارة المعرفة'
        WHEN 'management' THEN 'الإدارة العليا'
        WHEN 'partnerships' THEN 'الشراكات'
        WHEN 'private sector engagement' THEN 'إشراك القطاع الخاص'
        WHEN 'procurement' THEN 'المشتريات'
        WHEN 'programs' THEN 'البرامج'
        WHEN 'project implementation unit' THEN 'وحدة تنفيذ المشاريع'
        WHEN 'quality assurance' THEN 'ضمان الجودة'
        WHEN 'training' THEN 'التدريب'
    END
$$;

UPDATE departments SET name_ar = default_name_ar(name);

-- departments created later, by the loaders, get their Arabic name too
CREATE FUNCTION set_name_ar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.name_ar := coalesce(NEW.name_ar, default_name_ar(NEW.name));
    RETURN NEW;
END $$;
CREATE TRIGGER department_name_ar BEFORE INSERT ON departments
    FOR EACH ROW EXECUTE FUNCTION set_name_ar();
