package nuon

import future.keywords.contains
import future.keywords.if
import future.keywords.in

# TODO: promote to deny once allowed_cidr is set for every install
warn contains msg if {
	some rc in input.plan.resource_changes
	rc.type == "aws_security_group"
	rc.change.actions[_] in ["create", "update"]
	some ingress in rc.change.after.ingress
	"0.0.0.0/0" in ingress.cidr_blocks
	msg := sprintf("Security group '%s' allows 0.0.0.0/0. Set allowed_cidr to restrict who can reach the CRM.", [rc.address])
}
