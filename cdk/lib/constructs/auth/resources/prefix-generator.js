const crypto = require('crypto');

// Sends the custom resource result to CloudFormation. Node.js 24 removed context.done(), which the
// cfn-response module calls, so the response is sent with fetch.
const send = async (event, context, status, data, physicalResourceId) => {
  const body = JSON.stringify({
    Status: status,
    Reason: `See the details in CloudWatch Log Stream: ${context.logStreamName}`,
    PhysicalResourceId: physicalResourceId ?? event.PhysicalResourceId ?? context.logStreamName,
    StackId: event.StackId,
    RequestId: event.RequestId,
    LogicalResourceId: event.LogicalResourceId,
    Data: data,
  });
  const res = await fetch(event.ResponseURL, { method: 'PUT', headers: { 'content-type': '' }, body });
  console.log(`CloudFormation response: ${res.status}`);
};

exports.handler = async function (event, context) {
  try {
    console.log(event);
    if (event.RequestType == 'Delete') {
      return await send(event, context, 'SUCCESS');
    }

    const prefix = event.ResourceProperties.prefix ?? '';
    const length = event.ResourceProperties.length ?? '8';
    const generate = () => {
      const random = crypto.randomBytes(parseInt(length)).toString('hex');
      return `${prefix}${random.slice(0, length)}`;
    };

    if (event.RequestType == 'Create') {
      const generated = generate();
      return await send(event, context, 'SUCCESS', { generated }, generated);
    }
    if (event.RequestType == 'Update') {
      const current = event.PhysicalResourceId;
      if (current.startsWith(prefix)) {
        return await send(event, context, 'SUCCESS', { generated: current }, current);
      }
      const generated = generate();
      return await send(event, context, 'SUCCESS', { generated }, generated);
    }
  } catch (e) {
    console.log(e);
    await send(event, context, 'FAILED');
  }
};
