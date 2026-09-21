alter table tasks add column skip_reason varchar(32);

alter table tasks add constraint ck_tasks_skip_reason check (
    skip_reason is null or skip_reason in (
        'NO_TIME',
        'TIRED',
        'TOO_HARD',
        'DID_NOT_KNOW_WHAT_TO_DO',
        'FORGOT',
        'LOW_MOTIVATION',
        'OTHER'
    )
);
