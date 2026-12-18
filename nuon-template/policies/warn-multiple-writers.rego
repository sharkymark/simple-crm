package nuon

import future.keywords.contains
import future.keywords.if
import future.keywords.in

# TODO: promote to deny; SQLite allows one writer, so a second task corrupts the replica
warn contains msg if {
	some rc in input.plan.resource_changes
	rc.type == "aws_ecs_service"
	rc.change.actions[_] in ["create", "update"]
	rc.change.after.desired_count > 1
	msg := sprintf("ECS service '%s' has desired_count %d. The CRM stores data in SQLite and must run as a single task.", [rc.address, rc.change.after.desired_count])
}

warn contains msg if {
	some rc in input.plan.resource_changes
	rc.type == "aws_ecs_service"
	rc.change.actions[_] in ["create", "update"]
	rc.change.after.deployment_maximum_percent > 100
	msg := sprintf("ECS service '%s' can run two tasks during a deploy. Keep deployment_maximum_percent at 100 so only one task writes to SQLite.", [rc.address])
}
