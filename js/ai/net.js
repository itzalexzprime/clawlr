// A tiny neural network: inputs -> one hidden layer -> outputs, all tanh.
// The genome is every weight and bias in one flat array.

export function genomeSize({ inputs, hidden, outputs }) {
  return (inputs + 1) * hidden + (hidden + 1) * outputs;
}

// Weighted sums of one layer. Returns the next unused weight index.
function layer(genome, offset, from, count, into, to) {
  let g = offset;
  for (let o = 0; o < to; o++) {
    let sum = genome[g++]; // bias
    for (let i = 0; i < count; i++) sum += genome[g++] * from[i];
    into[o] = Math.tanh(sum);
  }
  return g;
}

export function forward(genome, shape, input, output, scratch = new Float64Array(shape.hidden)) {
  const next = layer(genome, 0, input, shape.inputs, scratch, shape.hidden);
  layer(genome, next, scratch, shape.hidden, output, shape.outputs);
}
