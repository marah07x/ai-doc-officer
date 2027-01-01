-- Undoes 005. Loses any Arabic names edited by hand.
DROP TRIGGER department_name_ar ON departments;
DROP FUNCTION set_name_ar();
DROP FUNCTION default_name_ar(TEXT);
ALTER TABLE departments DROP COLUMN name_ar;
