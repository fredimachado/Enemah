mod alignment;
mod compressor;
mod controller;
mod double;
mod eq;
mod filters;
mod gate;
mod input_eq;
mod network;
mod one_pole;
mod power;
mod preamp;
mod processor;
mod triode;

pub use controller::PluginController;
pub use processor::PluginProcessor;
soundor::export!(PluginProcessor, PluginController);
