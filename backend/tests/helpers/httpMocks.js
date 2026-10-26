export const createMockReq = ({ body = {}, params = {}, query = {}, user = null, headers = {} } = {}) => ({
  body,
  params,
  query,
  user,
  headers
});

export const createMockRes = () => {
  const response = {
    statusCode: 200,
    jsonPayload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.jsonPayload = payload;
      return this;
    }
  };

  return response;
};

export const createNextSpy = () => {
  const next = () => {
    next.called = true;
  };

  next.called = false;
  return next;
};
